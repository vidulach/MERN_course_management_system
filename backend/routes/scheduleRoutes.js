
const express = require('express')
const router = express.Router()

const {
    addSchedule,
    getAllSchedules,
    getMySchedules,
    getScheduleById,
    updateSchedule,
    deleteSchedule
} = require('../controllers/scheduleController')

// Add Daily Schedule
router.post('/add', addSchedule)

// Get All Daily Schedules
router.get('/all', getAllSchedules)

// Get My Schedules (Staff)
router.get('/my', getMySchedules)

// Get Schedule By ID
router.get('/:scheduleId', getScheduleById)

// Update Daily Schedule
router.put('/:scheduleId', updateSchedule)

// Delete Daily Schedule
router.delete('/:scheduleId', deleteSchedule)

module.exports = router
