
const express = require('express')
const router = express.Router()

const {
    addCourse,
    getAllCourses,
    getCourseById,
    updateCourse,
    deleteCourse
} = require('../controllers/courseController')

// Add Course
router.post('/add', addCourse)

// Get All Courses
router.get('/all', getAllCourses)

// Get Course By ID
router.get('/:courseId', getCourseById)

// Update Course
router.put('/:courseId', updateCourse)

// Delete Course
router.delete('/:courseId', deleteCourse)

module.exports = router
