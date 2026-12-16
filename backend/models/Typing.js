const mongoose = require("mongoose");

const typingSchema = new mongoose.Schema({
  sender: {
    type: String,
    required: true,
  },
  receiver: {
    type: String,
    required: true,
  },
  isTyping: {
    type: Boolean,
    default: false,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

typingSchema.index({ sender: 1, receiver: 1 }, { unique: true });

module.exports = mongoose.model("Typing", typingSchema);
