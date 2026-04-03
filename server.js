const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = express();

// --- CORS CONFIGURATION ---
app.use(cors({
  origin: "*", 
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

// Middlewares
app.use(express.json({ limit: '50mb' })); 
app.use(express.urlencoded({ limit: '50mb', extended: true }));

const SECRET_KEY = "selection_task_secret";
const mongoURI = "mongodb+srv://arfaashoukat_db_user:ArfaChef2026@recipe.kqth4oy.mongodb.net/recipeDB?retryWrites=true&w=majority&appName=recipe";

// Database Connection
mongoose.connect(mongoURI)
  .then(() => console.log("MongoDB Connected Successfully! ✅"))
  .catch(err => console.log("Database Connection Error: ❌", err));

// --- MODELS ---
const User = mongoose.model('User', new mongoose.Schema({
  email: { type: String, unique: true, required: true },
  password: { type: String, required: true }
}));

const Recipe = mongoose.model('Recipe', new mongoose.Schema({
  title: String,
  ingredients: String,
  instructions: String,
  category: String,
  time: String,
  difficulty: { type: String, default: "Easy" }, 
  rating: { type: Number, default: 5 }, 
  description: String,
  image: { type: String, default: "https://via.placeholder.com/300" },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' } 
}));

// --- AUTH MIDDLEWARE ---
const verifyToken = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(403).json({ message: "No token provided." });

  jwt.verify(token, SECRET_KEY, (err, decoded) => {
    if (err) return res.status(401).json({ message: "Invalid session. Please login again." });
    req.userId = decoded.userId; 
    next();
  });
};

// --- ROUTES ---
app.get('/', (req, res) => res.send("Recipe API is Running... 🚀"));

app.post('/api/register', async (req, res) => {
  const { email, password } = req.body;
  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ message: "User already exists." });
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({ email, password: hashedPassword });
    await newUser.save();
    res.status(201).json({ message: "User registered successfully! ✅" });
  } catch (error) {
    res.status(500).json({ message: "Error creating account." });
  }
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });
    if (user && await bcrypt.compare(password, user.password)) {
      const token = jwt.sign({ userId: user._id }, SECRET_KEY, { expiresIn: '24h' });
      res.json({ token, email: user.email, userId: user._id });
    } else {
      res.status(401).json({ message: "Invalid Credentials" });
    }
  } catch (error) {
    res.status(500).json({ message: "Login error" });
  }
});

app.get('/api/recipes', async (req, res) => {
  try {
    const data = await Recipe.find().populate('owner', 'email');
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: "Fetch error" });
  }
});

app.get('/api/recipes/:id', async (req, res) => {
  try {
    const recipe = await Recipe.findById(req.params.id);
    if (!recipe) return res.status(404).json({ message: "Recipe not found" });
    res.json(recipe);
  } catch (err) {
    res.status(500).json({ message: "Error fetching recipe" });
  }
});

app.post('/api/recipes', verifyToken, async (req, res) => {
  try {
    const recipe = new Recipe({ ...req.body, owner: req.userId });
    await recipe.save();
    res.status(201).json(recipe);
  } catch (error) {
    res.status(400).json({ message: "Error saving recipe." });
  }
});

app.put('/api/recipes/:id', verifyToken, async (req, res) => {
  try {
    const updatedRecipe = await Recipe.findOneAndUpdate(
      { _id: req.params.id, owner: req.userId },
      req.body,
      { new: true }
    );
    if (!updatedRecipe) return res.status(404).json({ message: "Unauthorized or Recipe not found" });
    res.json(updatedRecipe);
  } catch (error) {
    res.status(400).json({ message: "Update failed" });
  }
});

app.delete('/api/recipes/:id', verifyToken, async (req, res) => {
  try {
    const deleted = await Recipe.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!deleted) return res.status(404).json({ message: "Unauthorized or not found" });
    res.json({ message: "Recipe Deleted Successfully ✅" });
  } catch (error) {
    res.status(500).json({ message: "Delete error" });
  }
});

// --- VERCEL EXPORT FIX ---
const PORT = process.env.PORT || 5000;
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => console.log(`Server running on port ${PORT} 🚀`));
}

module.exports = app; // Vercel ke liye export lazmi hai