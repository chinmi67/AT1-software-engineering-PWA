const express = require("express");
const path = require("path");
const sqlite3 = require("sqlite3").verbose();
const app = express();

// Connect to SQLite database
const db = new sqlite3.Database('./workout.db', (err) => {
    if (err) {
        console.error('Error connecting to database:', err);
    } else {
        console.log('Connected to workout database');
    }
});

app.use(express.static(path.join(__dirname, "website")));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.get("/", function (req, res) {
    res.sendFile(path.join(__dirname, "website/index.html"));
});

// Route for generate-workout page
app.get("/generate-workout", function (req, res) {
    res.sendFile(path.join(__dirname, "website/generate-workout.html"));
});

// Route to handle workout generation
app.post("/generate", function (req, res) {
    const equipment = Array.isArray(req.body.equipment) 
        ? req.body.equipment 
        : [req.body.equipment];
    
    console.log("Selected equipment:", equipment);
    
    // Build dynamic SQL query based on selected equipment
    // Get exercises where the equipment columns match what user has
    const conditions = equipment.map(eq => {
        const columnMap = {
            'bodyweight': '(Bench = 0 AND Dumbbells = 0 AND "Medicine Ball" = 0 AND "Jump Rope" = 0 AND "Resistance Band" = 0)',
            'dumbbells': 'Dumbbells > 0',
            'barbell': 'Bench > 0',
            'kettlebell': '"Medicine Ball" > 0',
            'resistance_bands': '"Resistance Band" > 0',
            'pullup_bar': 'Bench > 0',
            'bench': 'Bench > 0',
            'yoga_mat': '(Bench = 0 AND Dumbbells = 0)',
            'jump_rope': '"Jump Rope" > 0',
            'medicine_ball': '"Medicine Ball" > 0'
        };
        return columnMap[eq];
    }).filter(Boolean);
    
    // Query to get exercises that can be done with available equipment
    const query = `
        SELECT Name, Reps, Sets, Rest, Bench, Dumbbells, "Medicine Ball", 
               "Jump Rope", "Resistance Band"
        FROM workout
        WHERE ${conditions.join(' OR ')}
        ORDER BY RANDOM()
        LIMIT 10
    `;
    
    db.all(query, [], (err, rows) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ 
                success: false, 
                error: 'Database query failed' 
            });
        }
        
        console.log(`Found ${rows.length} exercises`);
        
        // Generate a workout routine
        const workout = {
            success: true,
            equipment: equipment,
            exercises: rows,
            totalExercises: rows.length,
            estimatedDuration: calculateWorkoutDuration(rows)
        };
        
        res.json(workout);
    });
});

// Helper function to calculate workout duration
function calculateWorkoutDuration(exercises) {
    let totalSeconds = 0;
    exercises.forEach(ex => {
        // Parse rest time (e.g., "60 sec" -> 60)
        const restSeconds = parseInt(ex.Rest) || 0;
        // Estimate exercise time: reps * sets * 3 seconds per rep + rest
        const exerciseTime = (ex.Reps * ex.Sets * 3) + (restSeconds * ex.Sets);
        totalSeconds += exerciseTime;
    });
    
    const minutes = Math.round(totalSeconds / 60);
    return `${minutes} minutes`;
}

// Route to get all available exercises for a specific equipment
app.get("/api/exercises/:equipment", function (req, res) {
    const equipment = req.params.equipment;
    const columnMap = {
        'bench': 'Bench',
        'dumbbells': 'Dumbbells',
        'medicine_ball': 'Medicine_Ball',
        'jump_rope': 'Jump_Rope',
        'resistance_bands': 'Resistance_Band'
    };
    
    const column = columnMap[equipment];
    if (!column) {
        return res.status(400).json({ error: 'Invalid equipment type' });
    }
    
    const query = `SELECT * FROM workout WHERE ${column} = 1`;
    
    db.all(query, [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json({ exercises: rows });
    });
});

app.listen(8000, () => {
    console.log("Server is running on Port 8000");
    console.log("Visit http://localhost:8000/ or http://127.0.0.1:8000");
});

// Graceful shutdown
process.on('SIGINT', () => {
    db.close((err) => {
        if (err) {
            console.error('Error closing database:', err);
        } else {
            console.log('Database connection closed');
        }
        process.exit(0);
    });
});