
import asyncHandler from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { User } from "../models/user.model.js";
import { uploadOnCloudinary } from "../utils/cloundinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";



//method for registerUser
const registerUser = asyncHandler(async (req, res) => {

  //get user detail from frontend we can get this via req.body
  const { fullName, email, username, password } = req.body;
  console.log("email: ", email);
  console.log("password: ", password);


  //validation for user registration - not empty  
  if(
    [fullName, email, username, password].some((field) => !field ||
      field?.trim() === "")
  ){
    throw new ApiError(400, "All fields are required")
  }

  //check if user already exist: email, username
 const existedUser = await User.findOne({
    $or: [{ username }, { email }]
  })

  if(existedUser)
  {
    throw new ApiError(409, "User with email or  username already exist")
  }

  //check for avatar and local images 
  //the purpose of this part is to get the saved fils locations of the uploaded images, and reject the request if //
  // the required one (avatar) is missing.
  const avatarLocalPath = req.files?.avatar?.[0]?.path;
  const coverImageLocalPath = req.files?.coverImage?.[0]?.path;
  if(!avatarLocalPath){
    throw new ApiError(400, "Avatar file is required");
  }

  //upload on cloudinary
  const avatar = await uploadOnCloudinary(avatarLocalPath);
  const coverImage = await uploadOnCloudinary(coverImageLocalPath);
  if(!avatar)
  {
    throw new ApiError(400, "Avatar file is required");
  }
  //create user object - create entry in db
  const user = await User.create({
    fullName,
    avatar: avatar.url,
    coverImage: coverImage?.url || "",
    email,
    password,
    username: username.toLowerCase()
  });
  //check user is created or not 
  const createdUser = await User.findById(user._id).select("-password -refreshToken");

  if(!createdUser){
    throw new ApiError(500, "something went wrong while registering the user")
  }

  //sendong the response
  return res.status(201).json( 
    new ApiResponse(201, createdUser, "User registered Successfully")
  );

  //check for aimage and avatar
});

export {registerUser};
