
const db = require('../config/db')

// 1. Add Module
const addModule = async (req, res) => {
    try {
        const {
            courseId,
            moduleName,
            description,
            plannedHours,
            status
        } = req.body

        if (!courseId || !moduleName || !plannedHours) {
            return res.status(400).json({
                message: 'All required fields are missing'
            })
        }

        const statusMap = {
            upcoming: 'Pending',
            ongoing: 'Active',
            completed: 'Completed'
        }

        const dbStatus = statusMap[status || 'upcoming']

        if (!dbStatus) {
            return res.status(400).json({
                message: 'Invalid module status'
            })
        }

        // Check course exists
        const [course] = await db.execute(
            'SELECT course_id FROM courses WHERE course_id = ?',
            [courseId]
        )

        if (course.length === 0) {
            return res.status(404).json({
                message: 'Course not found'
            })
        }

        const sql = `
            INSERT INTO modules
            (course_id, module_name, description, planned_hours, status)
            VALUES (?, ?, ?, ?, ?)
        `

        const [result] = await db.execute(sql, [
            courseId,
            moduleName,
            description || null,
            plannedHours,
            dbStatus
        ])

        res.status(201).json({
            message: 'Module created successfully',
            moduleId: result.insertId,
            module: {
                courseId,
                moduleName,
                description,
                plannedHours,
                status: status || 'upcoming'
            }
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error creating module',
            error: err.message
        })
    }
}


// 2. Get Modules By Course ID
const getModulesByCourse = async (req, res) => {
    try {
        const { courseId } = req.params

        const sql = 'SELECT * FROM modules WHERE course_id = ?'

        const [result] = await db.execute(sql, [courseId])

        res.status(200).json({
            message: 'Modules fetched successfully',
            modules: result
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error fetching modules',
            error: err.message
        })
    }
}


// 3. Get Module By ID
const getModuleById = async (req, res) => {
    try {
        const { moduleId } = req.params

        const sql = 'SELECT * FROM modules WHERE module_id = ?'

        const [result] = await db.execute(sql, [moduleId])

        if (result.length === 0) {
            return res.status(404).json({
                message: 'Module not found'
            })
        }

        res.status(200).json({
            message: 'Module details fetched successfully',
            module: result[0]
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error fetching module',
            error: err.message
        })
    }
}


// 4. Update Module
const updateModule = async (req, res) => {
    try {
        const { moduleId } = req.params

        const {
            moduleName,
            description,
            plannedHours,
            status
        } = req.body

        const statusMap = {
            upcoming: 'Pending',
            ongoing: 'Active',
            completed: 'Completed'
        }

        const dbStatus = statusMap[status]

        if (!moduleName || !plannedHours || !dbStatus) {
            return res.status(400).json({
                message: 'Provide valid module details and status'
            })
        }

        const sql = `
            UPDATE modules
            SET module_name = ?,
                description = ?,
                planned_hours = ?,
                status = ?
            WHERE module_id = ?
        `

        const [result] = await db.execute(sql, [
            moduleName,
            description || null,
            plannedHours,
            dbStatus,
            moduleId
        ])

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Module not found'
            })
        }

        res.status(200).json({
            message: 'Module updated successfully'
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error updating module',
            error: err.message
        })
    }
}


// 5. Delete Module
const deleteModule = async (req, res) => {
    try {
        const { moduleId } = req.params

        // Check dependent schedules
        const [schedules] = await db.execute(
            'SELECT schedule_id FROM schedules WHERE module_id = ?',
            [moduleId]
        )

        if (schedules.length > 0) {
            return res.status(400).json({
                message: 'Cannot delete module because dependent schedules exist'
            })
        }

        const sql = 'DELETE FROM modules WHERE module_id = ?'

        const [result] = await db.execute(sql, [moduleId])

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Module not found'
            })
        }

        res.status(200).json({
            message: 'Module deleted successfully'
        })
    }
    catch (err) {
        res.status(500).json({
            message: 'Error deleting module',
            error: err.message
        })
    }
}


module.exports = {
    addModule,
    getModulesByCourse,
    getModuleById,
    updateModule,
    deleteModule
}


//post
//http://localhost:4444/module/add
/*
    {
    "courseId": 1,
    "moduleName": "Introduction to React",
    "description": "React fundamentals and components",
    "plannedHours": 25,
    "status": "upcoming"
}
*/

//put
//http://localhost:4444/module/1
/*
    {
    "moduleName": "Advanced React",
    "description": "Hooks and Context API",
    "plannedHours": 30,
    "status": "ongoing"
}
*/




