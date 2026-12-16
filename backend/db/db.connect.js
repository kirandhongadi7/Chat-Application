const mongoose = require("mongoose");
require("dotenv").config();

let connectPromise = null;

const connectDb = async () => {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    if (!connectPromise) {
        connectPromise = mongoose
            .connect(process.env.MONGO_URI)
            .then((conn) => {
                console.log(`MongoDB Connected: ${conn.connection.host}`);
                return conn.connection;
            })
            .catch((error) => {
                connectPromise = null;
                console.log(`Error: ${error.message}`);
                throw error;
            });
    }

    return connectPromise;
}

module.exports = {connectDb};