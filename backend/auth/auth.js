const jwt = require("jsonwebtoken")
const express = require("express")
const User = require("../models/User")
const bcrypt = require("bcrypt")
require("dotenv").config()
const router = express.Router()

const JWT_SECRET = process.env.JWT_SECRET



router.post("/register", async(req,res) =>{try{
        const {username, password} = req.body
        const userExist = await User.findOne({username})
        if(userExist){
            return res.status(400).json({message: "User already exist, Please Login"})
        }
        const hashPassword = await bcrypt.hash(password,10)
        const user = new User({username:username, password:hashPassword})
        await user.save() 
        const token = jwt.sign({id: user._id}, JWT_SECRET,{expiresIn: "7d"})
        res.status(201).json({token,username})
    }catch(err){
        res.status(500).json({message: "Internal Server Error",error:err.message})
    }
    
})


router.post("/login",async(req,res) =>{
    try{

         const {username, password} = req.body
         const user = await User.findOne({username})

         if(!user){
            return res.status(400).json({message: "Please register"})
         }

         const isPasswordMatch = await user.compassword(password)

         if(!isPasswordMatch){
            return res.status(400).json({message: "Invalid Password"})
         }

         res.status(201).json({
            message: "Successfully login",
            username: user.username
         })

    }catch(err){
         res.status(500).json({message: "Internal Server Error",error:err.message})
    }
})


module.exports = router