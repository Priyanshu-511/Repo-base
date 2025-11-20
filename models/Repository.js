const mongoose = require('mongoose');

const repositorySchema = new mongoose.Schema({
    name: { type: String, required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    files: [{ type: String }],
    public: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
    description: { type: String }, // Added for search.ejs
    html_url: { type: String }, // Added for search.ejs
});

const repo = mongoose.model('Repository', repositorySchema);
module.exports = repo;