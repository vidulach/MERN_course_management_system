
const db = require('../config/db')

// Helper: Validate date
const isValidDate = (date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
        return false
    }

    const d = new Date(date + 'T00:00:00')

    return !isNaN(d.getTime()) &&
        d.toISOString().slice(0, 10) === date
}


// Helper: Get staff IDs
const getStaffIds = (body) => {
    let staffIds = body.staffIds

    if (!staffIds && body.staffId) {
        staffIds = [body.staffId]
    }

    if (!Array.isArray(staffIds)) {
        return null
    }

    if (staffIds.length === 0) {
        return null
    }

    // Reject duplicate staff assignments
    if (new Set(staffIds.map(Number)).size !== staffIds.length) {
        return null
    }

    if (staffIds.some(id => !Number.isInteger(Number(id)) || Number(id) <= 0)) {
        return null
    }

    return staffIds.map(Number)
}


// Helper: Validate schedule details
const validateSchedule = (data) => {
    const {
        courseId,
        moduleId,
        scheduleDate,
        startTime,
        endTime,
        sessionType,
        status
    } = data

    const sessionTypes = ['theory', 'lab', 'practical']

    const statuses = [
        'scheduled',
        'completed',
        'missed',
        'cancelled'
    ]

    if (!courseId || !moduleId || !scheduleDate ||
        !startTime || !endTime || !sessionType || !status) {
        return false
    }

    if (!isValidDate(scheduleDate)) {
        return false
    }

    if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(startTime) ||
        !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(endTime)) {
        return false
    }

    if (startTime >= endTime) {
        return false
    }

    if (!sessionTypes.includes(sessionType)) {
        return false
    }

    if (!statuses.includes(status)) {
        return false
    }

    return true
}


// Helper: Check course and module
const checkCourseModule = async (connection, courseId, moduleId) => {

    const [result] = await connection.execute(
        `SELECT module_id
         FROM modules
         WHERE module_id = ? AND course_id = ?`,
        [moduleId, courseId]
    )

    return result.length > 0
}


// Helper: Check active staff
const checkStaff = async (connection, staffIds) => {

    const placeholders = staffIds.map(() => '?').join(',')

    const [result] = await connection.execute(
        `SELECT user_id
         FROM users
         WHERE user_id IN (${placeholders})
         AND role = 'Staff'
         AND status = 'Active'`,
        staffIds
    )

    return result.length === staffIds.length
}


// Helper: Check overlapping sessions
const checkOverlap = async (
    connection,
    staffIds,
    scheduleDate,
    startTime,
    endTime,
    excludeScheduleId = null
) => {

    const placeholders = staffIds.map(() => '?').join(',')

    let sql = `
        SELECT s.schedule_id, ss.staff_id
        FROM schedules s
        JOIN schedule_staff ss
        ON s.schedule_id = ss.schedule_id
        WHERE ss.staff_id IN (${placeholders})
        AND s.schedule_date = ?
        AND s.start_time < ?
        AND s.end_time > ?
    `

    const values = [
        ...staffIds,
        scheduleDate,
        endTime,
        startTime
    ]

    if (excludeScheduleId) {
        sql += ' AND s.schedule_id != ?'
        values.push(excludeScheduleId)
    }

    const [result] = await connection.execute(sql, values)

    return result.length > 0
}


// 1. Add Daily Schedule
const addSchedule = async (req, res) => {
    let connection

    try {
        const {
            courseId,
            moduleId,
            scheduleDate,
            startTime,
            endTime,
            sessionType,
            topic,
            status
        } = req.body

        const staffIds = getStaffIds(req.body)

        if (!validateSchedule(req.body) || !staffIds) {
            return res.status(400).json({
                message: 'Provide valid schedule details and staff IDs'
            })
        }

        connection = await db.getConnection()
        await connection.beginTransaction()

        // Check course and module
        const validModule = await checkCourseModule(
            connection,
            courseId,
            moduleId
        )

        if (!validModule) {
            await connection.rollback()

            return res.status(404).json({
                message: 'Course or module not found'
            })
        }

        // Check staff
        const validStaff = await checkStaff(connection, staffIds)

        if (!validStaff) {
            await connection.rollback()

            return res.status(400).json({
                message: 'Invalid or inactive staff member'
            })
        }

        // Check overlapping sessions
        const overlap = await checkOverlap(
            connection,
            staffIds,
            scheduleDate,
            startTime,
            endTime
        )

        if (overlap) {
            await connection.rollback()

            return res.status(400).json({
                message: 'Staff member already has an overlapping schedule'
            })
        }

        const sql = `
            INSERT INTO schedules
            (course_id, module_id, staff_id, schedule_date,
             start_time, end_time, session_type, topic,
             status, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `

        const [result] = await connection.execute(sql, [
            courseId,
            moduleId,
            staffIds[0],
            scheduleDate,
            startTime,
            endTime,
            sessionType,
            topic || null,
            status,
            req.user.user_id
        ])

        const scheduleId = result.insertId

        // Assign multiple staff members
        for (const staffId of staffIds) {
            await connection.execute(
                `INSERT INTO schedule_staff
                (schedule_id, staff_id)
                VALUES (?, ?)`,
                [scheduleId, staffId]
            )
        }

        await connection.commit()

        res.status(201).json({
            message: 'Daily schedule created successfully',
            scheduleId,
            staffIds
        })
    }
    catch (err) {
        if (connection) await connection.rollback()

        res.status(500).json({
            message: 'Error creating schedule',
            error: err.message
        })
    }
    finally {
        if (connection) connection.release()
    }
}


// 2. Get All Daily Schedules
const getAllSchedules = async (req, res) => {
    try {
        const sql = `
            SELECT
                s.*,
                c.course_name,
                m.module_name,
                (
                    SELECT JSON_ARRAYAGG(
                        JSON_OBJECT(
                            'staffId', u.user_id,
                            'staffName', u.name
                        )
                    )
                    FROM schedule_staff ss
                    JOIN users u ON ss.staff_id = u.user_id
                    WHERE ss.schedule_id = s.schedule_id
                ) AS assignedStaff
            FROM schedules s
            JOIN courses c ON s.course_id = c.course_id
            JOIN modules m ON s.module_id = m.module_id
            ORDER BY s.schedule_date, s.start_time
        `

        const [result] = await db.execute(sql)

        res.status(200).json({
            message: 'Schedules fetched successfully',
            schedules: result
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error fetching schedules',
            error: err.message
        })
    }
}


// 3. Get My Schedules (Logged-in Staff)
const getMySchedules = async (req, res) => {
    try {
        const staffId = req.user.user_id

        const sql = `
            SELECT
                s.*,
                c.course_name,
                m.module_name,
                u.name AS staff_name
            FROM schedules s
            JOIN courses c ON s.course_id = c.course_id
            JOIN modules m ON s.module_id = m.module_id
            JOIN schedule_staff ss ON s.schedule_id = ss.schedule_id
            JOIN users u ON ss.staff_id = u.user_id
            WHERE ss.staff_id = ?
            ORDER BY s.schedule_date, s.start_time
        `

        const [result] = await db.execute(sql, [staffId])

        res.status(200).json({
            message: 'My schedules fetched successfully',
            schedules: result
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error fetching my schedules',
            error: err.message
        })
    }
}


// 4. Get Schedule By ID
const getScheduleById = async (req, res) => {
    try {
        const { scheduleId } = req.params

        const sql = `
            SELECT
                s.*,
                c.course_name,
                m.module_name,
                (
                    SELECT JSON_ARRAYAGG(
                        JSON_OBJECT(
                            'staffId', u.user_id,
                            'staffName', u.name
                        )
                    )
                    FROM schedule_staff ss
                    JOIN users u ON ss.staff_id = u.user_id
                    WHERE ss.schedule_id = s.schedule_id
                ) AS assignedStaff
            FROM schedules s
            JOIN courses c ON s.course_id = c.course_id
            JOIN modules m ON s.module_id = m.module_id
            WHERE s.schedule_id = ?
        `

        const [result] = await db.execute(sql, [scheduleId])

        if (result.length === 0) {
            return res.status(404).json({
                message: 'Schedule not found'
            })
        }

        // Staff can view only their own assignments
        if (
            req.user.role === 'Staff' &&
            !await isAssigned(scheduleId, req.user.user_id)
        ) {
            return res.status(403).json({
                message: 'You can only view your own schedules'
            })
        }

        res.status(200).json({
            message: 'Schedule details fetched successfully',
            schedule: result[0]
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error fetching schedule',
            error: err.message
        })
    }
}


// Helper: Check staff assignment
const isAssigned = async (scheduleId, staffId) => {
    const [result] = await db.execute(
        `SELECT id FROM schedule_staff
         WHERE schedule_id = ? AND staff_id = ?`,
        [scheduleId, staffId]
    )

    return result.length > 0
}


// 5. Update Daily Schedule
const updateSchedule = async (req, res) => {
    let connection

    try {
        const { scheduleId } = req.params

        const {
            courseId,
            moduleId,
            scheduleDate,
            startTime,
            endTime,
            sessionType,
            topic,
            status
        } = req.body

        const staffIds = getStaffIds(req.body)

        if (!validateSchedule(req.body) || !staffIds) {
            return res.status(400).json({
                message: 'Provide valid schedule details and staff IDs'
            })
        }

        connection = await db.getConnection()
        await connection.beginTransaction()

        // Check schedule exists
        const [existing] = await connection.execute(
            'SELECT schedule_id FROM schedules WHERE schedule_id = ?',
            [scheduleId]
        )

        if (existing.length === 0) {
            await connection.rollback()

            return res.status(404).json({
                message: 'Schedule not found'
            })
        }

        // Schedule with teaching logs cannot be changed
        const [logs] = await connection.execute(
            'SELECT log_id FROM teaching_logs WHERE schedule_id = ?',
            [scheduleId]
        )

        if (logs.length > 0) {
            await connection.rollback()

            return res.status(400).json({
                message: 'Schedule with teaching logs cannot be updated'
            })
        }

        const validModule = await checkCourseModule(
            connection,
            courseId,
            moduleId
        )

        if (!validModule) {
            await connection.rollback()

            return res.status(404).json({
                message: 'Course or module not found'
            })
        }

        const validStaff = await checkStaff(connection, staffIds)

        if (!validStaff) {
            await connection.rollback()

            return res.status(400).json({
                message: 'Invalid or inactive staff member'
            })
        }

        const overlap = await checkOverlap(
            connection,
            staffIds,
            scheduleDate,
            startTime,
            endTime,
            scheduleId
        )

        if (overlap) {
            await connection.rollback()

            return res.status(400).json({
                message: 'Staff member already has an overlapping schedule'
            })
        }

        const sql = `
            UPDATE schedules
            SET course_id = ?,
                module_id = ?,
                staff_id = ?,
                schedule_date = ?,
                start_time = ?,
                end_time = ?,
                session_type = ?,
                topic = ?,
                status = ?
            WHERE schedule_id = ?
        `

        await connection.execute(sql, [
            courseId,
            moduleId,
            staffIds[0],
            scheduleDate,
            startTime,
            endTime,
            sessionType,
            topic || null,
            status,
            scheduleId
        ])

        // Update staff assignments
        await connection.execute(
            'DELETE FROM schedule_staff WHERE schedule_id = ?',
            [scheduleId]
        )

        for (const staffId of staffIds) {
            await connection.execute(
                `INSERT INTO schedule_staff
                (schedule_id, staff_id)
                VALUES (?, ?)`,
                [scheduleId, staffId]
            )
        }

        await connection.commit()

        res.status(200).json({
            message: 'Daily schedule updated successfully'
        })
    }
    catch (err) {
        if (connection) await connection.rollback()

        res.status(500).json({
            message: 'Error updating schedule',
            error: err.message
        })
    }
    finally {
        if (connection) connection.release()
    }
}


// 6. Delete Daily Schedule
const deleteSchedule = async (req, res) => {
    let connection

    try {
        const { scheduleId } = req.params

        connection = await db.getConnection()
        await connection.beginTransaction()

        // Check schedule exists
        const [existing] = await connection.execute(
            'SELECT schedule_id FROM schedules WHERE schedule_id = ?',
            [scheduleId]
        )

        if (existing.length === 0) {
            await connection.rollback()

            return res.status(404).json({
                message: 'Schedule not found'
            })
        }

        // Check teaching logs
        const [logs] = await connection.execute(
            'SELECT log_id FROM teaching_logs WHERE schedule_id = ?',
            [scheduleId]
        )

        if (logs.length > 0) {
            await connection.rollback()

            return res.status(400).json({
                message: 'Schedule with teaching logs cannot be deleted'
            })
        }

        // Delete staff assignments
        await connection.execute(
            'DELETE FROM schedule_staff WHERE schedule_id = ?',
            [scheduleId]
        )

        // Delete schedule
        await connection.execute(
            'DELETE FROM schedules WHERE schedule_id = ?',
            [scheduleId]
        )

        await connection.commit()

        res.status(200).json({
            message: 'Daily schedule deleted successfully'
        })
    }
    catch (err) {
        if (connection) await connection.rollback()

        res.status(500).json({
            message: 'Error deleting schedule',
            error: err.message
        })
    }
    finally {
        if (connection) connection.release()
    }
}


module.exports = {
    addSchedule,
    getAllSchedules,
    getMySchedules,
    getScheduleById,
    updateSchedule,
    deleteSchedule
}


/*
    post
     http://localhost:4444/schedule/add
    {
    "courseId": 1,
    "moduleId": 1,
    "staffIds": [2],
    "scheduleDate": "2027-01-11",
    "startTime": "10:00",
    "endTime": "12:00",
    "sessionType": "theory",
    "topic": "React Components",
    "status": "scheduled"
    }

    put 
    http://localhost:4444/schedule/1

    {
    "courseId": 1,
    "moduleId": 1,
    "staffIds": [3, 4, 5],
    "scheduleDate": "2027-01-11",
    "startTime": "14:00",
    "endTime": "16:00",
    "sessionType": "lab",
    "topic": "React Hooks",
    "status": "scheduled"
    }

    */
