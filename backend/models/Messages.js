const mongoose = require("mongoose")
const messagesSchema = new mongoose.Schema({
    sender:{
        type: String,
        required: true
    },
    receiver:{
        type: String,
        required: true,
    },
    message:{
        type: String,
        required: true,
    },
    read:{
        type: Boolean,
        default: false,
    },
    readAt:{
        type: Date,
        default: null,
    }
},
{
    timestamps: true
}
)

module.exports = mongoose.model("Messages", messagesSchema)