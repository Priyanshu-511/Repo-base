const mongoose = require('mongoose');

require('dotenv').config()

// uri = 'mongodb://localhost:27017/databases'

// uri = 'mongodb://localhost:27017/gitclone'

uri = process.env.URI;

const dB = async ()=>{
    try {
        await mongoose.connect(uri,{
            useNewUrlParser: true,
            useUnifiedTopology: true,
        })
        console.log('mongoDB is connected...');
    } catch (err) {
        console.log('error is connected:',err);
        process.exit(1);
    }
}

module.exports = dB;