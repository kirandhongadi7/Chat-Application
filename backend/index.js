const express = require("express")
const cors = require("cors")
const { connectDb } = require("./db/db.connect")
const dns = require("dns")
dns.setServers(["8.8.8.8","1.1.1.1"])
require("dotenv").config()
const {Server} = require("socket.io")
const http = require("http")

const app = express()
const server = http.createServer(app)
const io = new Server(server,{
    cors:{
        origin: "http://localhost:3000"
    }
})
const Messages = require("./models/Messages")


app.use(cors())
app.use(express.json())

const authRouter = require("./auth/auth")
const User = require("./models/User")



app.get("/", (req,res) =>{
    res.send("Working fine")
})
app.use("/auth",authRouter)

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

app.get("/messages", async(req,res) =>{
    const {sender,receiver} = req.query
    try{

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

app.get("/users",async(req,res) =>{
    const {currentUser} = req.query;
    try{
   const users = await User.find({username: {$ne:currentUser}}) 
   res.json(users)    
    }catch(e){
        res.json({message:"Error fetching Users"})
    }
})

const PORT = process.env.PORT || 5001
connectDb()
    .then(() => {
        server.listen(PORT, () => {
            console.log("Server started successfully");
        });
    })
    .catch((err) => {
        console.log("MongoDB connection failed:", err);
    });