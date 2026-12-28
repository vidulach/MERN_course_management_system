
const db = require('../config/db')

// 1. Add Course
const addCourse = async (req, res) => {
    try {
        const {
            courseName,
            description,
            startDate,
            endDate,
            totalPlannedHours,
            status
        } = req.body

        if (!courseName || !startDate || !endDate || !totalPlannedHours) {
            return res.status(400).json({
                message: 'All required fields are missing'
            })
        }

        const statusMap = {
            upcoming: 'Pending',
            ongoing: 'Active',
            completed: 'Completed',
            cancelled: 'Cancelled'
        }

        const dbStatus = statusMap[status || 'upcoming']

        if (!dbStatus) {
            return res.status(400).json({
                message: 'Invalid course status'
            })
        }

        const sql = `
            INSERT INTO courses
            (course_name, description, start_date, end_date,
             total_planned_hours, status)
            VALUES (?, ?, ?, ?, ?, ?)
        `

        const [result] = await db.execute(sql, [
            courseName,
            description || null,
            startDate,
            endDate,
            totalPlannedHours,
            dbStatus
        ])

        res.status(201).json({
            message: 'Course created successfully',
            courseId: result.insertId,
            course: {
                courseName,
                description,
                startDate,
                endDate,
                totalPlannedHours,
                status: status || 'upcoming'
            }
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error creating course',
            error: err.message
        })
    }
}


// 2. Get All Courses
const getAllCourses = async (req, res) => {
    try {
        const sql = 'SELECT * FROM courses'

        const [result] = await db.execute(sql)

        res.status(200).json({
            message: 'Courses fetched successfully',
            courses: result
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error fetching courses',
            error: err.message
        })
    }
}


// 3. Get Course By ID
const getCourseById = async (req, res) => {
    try {
        const { courseId } = req.params

        const sql = 'SELECT * FROM courses WHERE course_id = ?'

        const [result] = await db.execute(sql, [courseId])

        if (result.length === 0) {
            return res.status(404).json({
                message: 'Course not found'
            })
        }

        res.status(200).json({
            message: 'Course details fetched successfully',
            course: result[0]
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error fetching course',
            error: err.message
        })
    }
}


// 4. Update Course
const updateCourse = async (req, res) => {
    try {
        const { courseId } = req.params

        const {
            courseName,
            description,
            startDate,
            endDate,
            totalPlannedHours,
            status
        } = req.body

        const statusMap = {
            upcoming: 'Pending',
            ongoing: 'Active',
            completed: 'Completed',
            cancelled: 'Cancelled'
        }

        const dbStatus = statusMap[status]

        if (!courseName || !startDate || !endDate || !totalPlannedHours || !dbStatus) {
            return res.status(400).json({
                message: 'Provide valid course details and status'
            })
        }

        const sql = `
            UPDATE courses
            SET course_name = ?,
                description = ?,
                start_date = ?,
                end_date = ?,
                total_planned_hours = ?,
                status = ?
            WHERE course_id = ?
        `

        const [result] = await db.execute(sql, [
            courseName,
            description || null,
            startDate,
            endDate,
            totalPlannedHours,
            dbStatus,
            courseId
        ])

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Course not found'
            })
        }

        res.status(200).json({
            message: 'Course updated successfully'
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error updating course',
            error: err.message
        })
    }
}


// 5. Delete Course
const deleteCourse = async (req, res) => {
    try {
        const { courseId } = req.params

        const sql = 'DELETE FROM courses WHERE course_id = ?'

        const [result] = await db.execute(sql, [courseId])

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Course not found'
            })
        }

        res.status(200).json({
            message: 'Course deleted successfully'
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error deleting course',
            error: err.message
        })
    }
}


module.exports = {
    addCourse,
    getAllCourses,
    getCourseById,
    updateCourse,
    deleteCourse
}
