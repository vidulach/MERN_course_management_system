const express = require('express')
const cors = require('cors')

const app = express()

app.use(cors())
app.use(express.json())

const courseRoutes = require('./routes/courseRoutes')

app.use('/course', courseRoutes)

module.exports = app