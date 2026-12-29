
const db = require('../config/db');
const bcrypt = require('bcrypt');

// 1. Add Staff
const addStaff = async (req, res) => {
    try {
        const { name, email, password, phone, designation } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: 'Name, email and password are required'
            });
        }

        const [existing] = await db.query(
            'SELECT user_id FROM users WHERE email = ?',
            [email]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                message: 'Email already exists'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const [result] = await db.query(
            `INSERT INTO users
            (name, email, password, phone, designation, role, status)
            VALUES (?, ?, ?, ?, ?, 'Staff', 'Active')`,
            [name, email, hashedPassword, phone || null, designation || null]
        );

        res.status(201).json({
            message: 'Staff created successfully',
            staffId: result.insertId
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Failed to add staff' });
    }
};


// 2. Get All Staff
const getAllStaff = async (req, res) => {
    try {
        const [staff] = await db.query(
            `SELECT user_id, name, email, phone, designation, role, status
            FROM users WHERE LOWER(role) = 'staff'`
        );

        res.status(200).json({
            message: 'Staff list fetched successfully',
            staff
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Failed to fetch staff' });
    }
};


// 3. Get Staff By ID
const getStaffById = async (req, res) => {
    try {
        const { staffId } = req.params;

        const [staff] = await db.query(
            `SELECT user_id, name, email, phone, designation, role, status
            FROM users
            WHERE user_id = ? AND LOWER(role) = 'staff'`,
            [staffId]
        );

        if (staff.length === 0) {
            return res.status(404).json({ message: 'Staff not found' });
        }

        res.status(200).json({
            message: 'Staff details fetched successfully',
            staff: staff[0]
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Failed to fetch staff' });
    }
};


// 4. Update Staff
const updateStaff = async (req, res) => {
    try {
        const { staffId } = req.params;
        const { name, email, phone, designation } = req.body;

        if (!name || !email) {
            return res.status(400).json({
                message: 'Name and email are required'
            });
        }

        const [existing] = await db.query(
            `SELECT user_id FROM users
            WHERE user_id = ? AND LOWER(role) = 'staff'`,
            [staffId]
        );

        if (existing.length === 0) {
            return res.status(404).json({ message: 'Staff not found' });
        }

        const [emailCheck] = await db.query(
            'SELECT user_id FROM users WHERE email = ? AND user_id != ?',
            [email, staffId]
        );

        if (emailCheck.length > 0) {
            return res.status(409).json({ message: 'Email already exists' });
        }

        await db.query(
            `UPDATE users
            SET name = ?, email = ?, phone = ?, designation = ?
            WHERE user_id = ?`,
            [name, email, phone || null, designation || null, staffId]
        );

        res.status(200).json({ message: 'Staff updated successfully' });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Failed to update staff' });
    }
};


// 5. Deactivate Staff
const deactivateStaff = async (req, res) => {
    try {
        const { staffId } = req.params;

        const [result] = await db.query(
            `UPDATE users SET status = 'Inactive'
            WHERE user_id = ? AND LOWER(role) = 'staff'`,
            [staffId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Staff not found' });
        }

        res.status(200).json({
            message: 'Staff deactivated successfully'
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Failed to deactivate staff' });
    }
};


// 6. Activate Staff
const activateStaff = async (req, res) => {
    try {
        const { staffId } = req.params;

        const [result] = await db.query(
            `UPDATE users SET status = 'Active'
            WHERE user_id = ? AND LOWER(role) = 'staff'`,
            [staffId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Staff not found' });
        }

        res.status(200).json({
            message: 'Staff reactivated successfully'
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Failed to activate staff' });
    }
};


module.exports = {
    addStaff,
    getAllStaff,
    getStaffById,
    updateStaff,
    deactivateStaff,
    activateStaff
};
