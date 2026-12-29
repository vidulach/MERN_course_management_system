
const express = require('express')
const router = express.Router()

const {
    addModule,
    getModulesByCourse,
    getModuleById,
    updateModule,
    deleteModule
} = require('../controllers/moduleController')

// Add Module
router.post('/add', addModule)

// Get Modules By Course ID
router.get('/course/:courseId', getModulesByCourse)

// Get Module By ID
router.get('/:moduleId', getModuleById)

// Update Module
router.put('/:moduleId', updateModule)

// Delete Module
router.delete('/:moduleId', deleteModule)

module.exports = router
