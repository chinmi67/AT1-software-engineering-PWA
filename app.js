const express = require("express");
const path = require("path");
const Database = require("better-sqlite3");
const app = express();

// Connect to SQLite database
const db = new Database('./workout.db');
console.log('Connected to workout database');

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
    const conditions = [];
    
    equipment.forEach(eq => {
        switch(eq) {
            case 'bodyweight':
                // Bodyweight exercises have all equipment = 0
                conditions.push('(Bench = 0 AND Dumbells = 0 AND "Medicine Ball" = 0 AND "Jump Rope" = 0 AND "Resistance Band" = 0)');
                break;
            case 'Dumbells':
                conditions.push('Dumbells = 1');
                break;
            case 'barbell':
            case 'pullup_bar':
            case 'bench':
                conditions.push('Bench = 1');
                break;
            case 'kettlebell':
            case 'medicine_ball':
                conditions.push('"Medicine Ball" = 1');
                break;
            case 'jump_rope':
                conditions.push('"Jump Rope" = 1');
                break;
            case 'resistance_bands':
                conditions.push('"Resistance Band" = 1');
                break;
            case 'yoga_mat':
                // Yoga mat exercises are typically bodyweight floor exercises
                conditions.push('(Bench = 0 AND Dumbells = 0 AND "Medicine Ball" = 0 AND "Jump Rope" = 0 AND "Resistance Band" = 0)');
                break;
        }
    });
    
    if (conditions.length === 0) {
        return res.status(400).json({ 
            success: false, 
            error: 'No valid equipment selected' 
        });
    }
    
    // Query to get exercises that can be done with available equipment
    const query = `
        SELECT Name, Reps, Sets, Rest, Bench, Dumbells, "Medicine Ball", 
               "Jump Rope", "Resistance Band"
        FROM workout
        WHERE ${conditions.join(' OR ')}
        ORDER BY RANDOM()
        LIMIT 10
    `;
    
    console.log("SQL Query:", query);
    
    try {
        const rows = db.prepare(query).all();
        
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
    } catch (err) {
        console.error('Database error:', err);
        return res.status(500).json({ 
            success: false, 
            error: 'Database query failed' 
        });
    }
});

// Helper function to calculate workout duration
function calculateWorkoutDuration(exercises) {
    let totalSeconds = 0;
    exercises.forEach(ex => {
        // Parse rest time (e.g., "60 sec" -> 60)
        const restMatch = ex.Rest.match(/(\d+)/);
        const restSeconds = restMatch ? parseInt(restMatch[1]) : 60;
        // Estimate exercise time: reps * sets * 3 seconds per rep + rest between sets
        const exerciseTime = (ex.Reps * ex.Sets * 3) + (restSeconds * (ex.Sets - 1));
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
        'dumbells': 'Dumbells',
        'medicine_ball': '"Medicine Ball"',
        'jump_rope': '"Jump Rope"',
        'resistance_bands': '"Resistance Band"'
    };
    
    const column = columnMap[equipment];
    if (!column) {
        return res.status(400).json({ error: 'Invalid equipment type' });
    }
    
    const query = `SELECT * FROM workout WHERE ${column} = 1`;
    
    try {
        const rows = db.prepare(query).all();
        res.json({ exercises: rows });
    } catch (err) {
        return res.status(500).json({ error: 'Database error' });
    }
});

app.get("/workout-assistant", function (req, res) {
    res.sendFile(path.join(__dirname, "website/workout-assistant.html"));
});

app.listen(8000, () => {
    console.log("Server is running on Port 8000");
    console.log("Visit http://localhost:8000/ or http://127.0.0.1:8000");
});

// Graceful shutdown
process.on('SIGINT', () => {
    db.close();
    console.log('Database connection closed');
    process.exit(0);
});