import asyncHandler from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { UserModel } from "../models/user.model.js";
import { uploadOnCloudinary } from "../utils/cloundinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";



const generateAccessTokenAndRefreshToken = async (userId) => {
  try {
    const user = await UserModel.findById(userId);
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    //we have Successfully generate the access and refresh token but we need to storw this also in user
    user.refreshToken = refreshToken; //matlab user ka jo refresh toke usme app yeh bala new refresh token save kar doo

    //abh UserModel ko save krrr leta hai
    await user.save({ validateBeforeSave: false });
    return { accessToken, refreshToken };
  } catch (error) {
    throw new ApiError(
      500,
      "Something went wrong while generating the access and refresh token"
    );
  }
};



//method for registerUser
const registerUser = asyncHandler(async (req, res) => {
  console.log("body:", req.body);
  console.log("files:", req.files);
  //get user detail from frontend we can get this via req.body
  const { fullName, email, userName, password } = req.body;
  console.log("email: ", email);
  console.log("password: ", password);

  //validation for user registration - not empty
  if (
    [fullName, email, userName, password].some(
      (field) => !field || field?.trim() === ""
    )
  ) {
    throw new ApiError(400, "All fields are required");
  }

  //check if user already exist: email, userName
  const existedUser = await UserModel.findOne({
    $or: [{ userName }, { email }],
  });
  console.log(existedUser);
  if (existedUser) {
    throw new ApiError(409, "User with email or  userName already exist");
  }

  //check for avatar and local images
  //the purpose of this part is to get the saved fils locations of the uploaded images, and reject the request if //
  // the required one (avatar) is missing.
  const avatarLocalPath = req.files?.avatar?.[0]?.path;
  const coverImageLocalPath = req.files?.coverImage?.[0]?.path;
  console.log(avatarLocalPath);
  console.log(coverImageLocalPath);
  if (!avatarLocalPath) {
    throw new ApiError(400, "Avatar file is required");
  }

  //upload on cloudinary
  const avatar = await uploadOnCloudinary(avatarLocalPath);
  const coverImage = await uploadOnCloudinary(coverImageLocalPath);
  if (!avatar) {
    throw new ApiError(400, "Avatar file is required");
  }
  //create user object - create entry in db
  const user = await UserModel.create({
    fullName,
    avatar: avatar.url,
    coverImage: coverImage?.url || "",
    email,
    password,
    userName: userName.toLowerCase(),
  });
  //check user is created or not
  const createdUser = await UserModel.findById(user._id).select(
    "-password -refreshToken"
  );

  if (!createdUser) {
    throw new ApiError(500, "something went wrong while registering the user");
  }

  //sendong the response
  return res
    .status(201)
    .json(new ApiResponse(201, createdUser, "User registered Successfully"));

  //check for image and avatar
});



const loginUser = asyncHandler(async (req, res) => {
  //get the userName, email and password from req.body
  const { userName, email, password } = req.body;

  //check the userName or email
  if ((!userName && !email) || !password) {
    throw new ApiError(400, "userName or password is required");
  }

  //find the userName or email if not found return the ApiError
  const user = await UserModel.findOne({
    $or: [{ userName }, { email }],
  });

  console.log("user is :- ", user); //is user mein mera pass full usermodel ka data aa gya hai

  if (!user) {
    throw new ApiError(404, "User does not exist");
  }

  const isPasswordValid = await user.isPasswordCorrect(password);

  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid user crendentails");
  }

  const { accessToken, refreshToken } =
    await generateAccessTokenAndRefreshToken(user._id);// is user._id se hum usermodel ke data user ki id ke sath ek new access and refresh token generate jrawa rahe rahe same user ke liya login ke baad 

  const loggedInUser = await UserModel.findById(user._id).select(  //idher hum user._is se user ko find kar rahe or user user mein password or refreshtoken nikal rahe takin hum response mein baje gye 
    "-password -refreshToken"
  );

  const options = { httpOnly: true, secure: true }; 

  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new ApiResponse(
        200,
        { user: loggedInUser, accessToken, refreshToken },
        "User logged in successfully"
      )
    );
});



const logoutUser = asyncHandler(async (req, res) => {
  await UserModel.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        refreshToken: undefined
      },
    },
    {
      new: true
    }
  )

  const options = { httpOnly: true, secure: true };

  res.status(200).clearCookie("accessToken", options).clearCookie("refreshToken", options)
  .json(new ApiResponse(200, {}, "User logged out"))
});
export { registerUser, loginUser, logoutUser };
