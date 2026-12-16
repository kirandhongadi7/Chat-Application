const express = require("express")
const cors = require("cors")
const { connectDb } = require("./db/db.connect")
const dns = require("dns")
if (!process.env.VERCEL) {
    dns.setServers(["8.8.8.8","1.1.1.1"])
}
require("dotenv").config()
const {Server} = require("socket.io")
const http = require("http")

const app = express()
const server = http.createServer(app)
const io = new Server(server,{
    cors:{
        origin: [
            "http://localhost:3000",
            process.env.CLIENT_URL,
        ].filter(Boolean)
    }
})
const Messages = require("./models/Messages")
const Typing = require("./models/Typing")


app.use(cors())
app.use(express.json())

const authRouter = require("./auth/auth")
const User = require("./models/User")



const ensureDb = async (req, res, next) => {
    try {
        await connectDb();
        next();
    } catch (err) {
        res.status(500).json({ message: "Database connection failed", error: err.message });
    }
};

app.get("/", (req,res) =>{
    res.send("Working fine")
})
app.use("/auth", ensureDb, authRouter)

io.on("connection",(socket) =>{
    console.log("User connected", socket.id);

    socket.on("send_message", async (data) =>{
        const {sender,receiver,message} = data;
        const newMessage = new Messages({sender,receiver,message})
        await newMessage.save()
        socket.broadcast.emit("receive_message",data)
    })
    socket.on("disconnect",() =>{
        console.log("User disconnected",socket.id);
        
    })
})

app.get("/messages", ensureDb, async(req,res) =>{
    const {sender,receiver} = req.query
    try{
        res.set("Cache-Control", "no-store")
        if (sender && receiver) {
            await Messages.updateMany(
                { sender: receiver, receiver: sender, read: { $ne: true } },
                { $set: { read: true, readAt: new Date() } }
            )
        }
        const messages = await Messages.find({
            $or:[
                {sender,receiver},
                {sender:receiver, receiver: sender}
            ]
        }).sort({createdAt: 1})

        res.json(messages)

    }catch(e){
        return res.status(500).json({message: "Error fetching messages"})
        
    }
})

app.get("/messages/incoming", ensureDb, async(req,res) =>{
    const {receiver} = req.query
    if (!receiver) {
        return res.status(400).json({message: "receiver is required"})
    }
    try{
        res.set("Cache-Control", "no-store")
        const incoming = await Messages.find({receiver})
            .select("sender createdAt read")
            .sort({createdAt: -1})
        res.json(incoming)
    }catch(e){
        return res.status(500).json({message: "Error fetching incoming messages"})
    }
})

app.post("/messages", ensureDb, async(req,res) =>{
    const {sender,receiver,message} = req.body
    if (!sender || !receiver || !message?.trim()) {
        return res.status(400).json({message: "sender, receiver, and message are required"})
    }
    try{
        const newMessage = new Messages({
            sender,
            receiver,
            message: message.trim()
        })
        const saved = await newMessage.save()
        await Typing.updateOne(
            { sender, receiver },
            { $set: { isTyping: false, updatedAt: new Date() } }
        )
        res.status(201).json(saved)
    }catch(e){
        return res.status(500).json({message: "Error saving message", error: e.message})
    }
})

app.post("/typing", ensureDb, async(req,res) =>{
    const {sender, receiver, isTyping} = req.body
    if (!sender || !receiver) {
        return res.status(400).json({message: "sender and receiver are required"})
    }
    try{
        await Typing.updateOne(
            { sender, receiver },
            { $set: { isTyping: Boolean(isTyping), updatedAt: new Date() } },
            { upsert: true }
        )
        res.json({ ok: true })
    }catch(e){
        return res.status(500).json({message: "Error updating typing status"})
    }
})

app.get("/typing", ensureDb, async(req,res) =>{
    const {sender, receiver} = req.query
    if (!sender || !receiver) {
        return res.status(400).json({message: "sender and receiver are required"})
    }
    try{
        res.set("Cache-Control", "no-store")
        const status = await Typing.findOne({ sender, receiver })
        const active = Boolean(
            status &&
            status.isTyping &&
            Date.now() - new Date(status.updatedAt).getTime() < 4000
        )
        res.json({ isTyping: active })
    }catch(e){
        return res.status(500).json({message: "Error fetching typing status"})
    }
})

app.get("/users", ensureDb, async(req,res) =>{
    const {currentUser} = req.query;
    try{
        res.set("Cache-Control", "no-store")
        const users = await User.find({username: {$ne:currentUser}}).select("-password")
        res.json(users)
    }catch(e){
        res.status(500).json({message:"Error fetching Users"})
    }
})

const PORT = process.env.PORT || 5001
if (!process.env.VERCEL) {
    connectDb()
        .then(() => {
            server.listen(PORT, () => {
                console.log("Server started successfully");
            });
        })
        .catch((err) => {
            console.log("MongoDB connection failed:", err);
        });
}

module.exports = app;