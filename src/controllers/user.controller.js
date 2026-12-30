import asyncHandler from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { UserModel } from "../models/user.model.js";
import { Subscription } from "../models/subscription.models.js"
import { uploadOnCloudinary } from "../utils/cloundinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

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


const refreshToken = asyncHandler(async (req, res) => {
  try {
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken; // ho saktha hai koi phone se use kar raha tho req.body se bi hum token le sakthe hai
  
    if(!incomingRefreshToken)
    {
      throw new ApiError(401, "refresh token not found");
    }
    /**
     * abh yeh bale old refresh token ko hum env bale refesh ke sath verify kre gye
     It recalculates the signature from the token's header and payload, using your secret.
     It compares that with the signature in the token. If someone changed the _id, they won't match, and it throws invalid signature.
     */
    const decodedToken = jwt.verify(incomingRefreshToken, process.env.JWT_REFRESH_SECRET);

    const user = await UserModel.findById(decodedToken._id);

    if(!user || incomingRefreshToken !== user?.refreshToken)
    {
      throw new ApiError(401  , "RefreshToken is expired or already used")
    }
    
    const { accessToken, refreshToken } = await generateAccessTokenAndRefreshToken(user._id);

    const options = { httpOnly: true, secure: true };

    return res.status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(new ApiResponse(200, { accessToken, refreshToken }, "Access token refreshed successfully"));
      
  } catch (error) {
    throw new ApiError(500, "Invalid or expired refresh token")
  }

});


const changeCurrentPassword = asyncHandler(async(req, res) => {
  //taking the old passwrod and new password from req.body we need both for changing the password
  const { oldPassword, newPassword } = req.body;

  //reteriving the user from the database
  const user = await UserModel.findById(req.user?.id);
  
  //checking the oldpassword entered by the user with the password saved in the database
  const isPasswordCorrect = await user.isPasswordCorrect(oldPassword);

  if(!isPasswordCorrect)
  {
    throw new ApiError(400, "Invalid old password")
  }

  //setting the new password for the user 
  user.password = newPassword;
  //saving the new password in the database
  user.save({validateBeforeSave: false});

  //sending the new response to the user getting my or not 
  return res    
  .status(200)
  .json(new ApiResponse(200, {}, "Password changed Successfully"))
});


const getCurrentUser = asyncHandler(async (req, res) => {
  return res
  .status(200)
  .json(
    new ApiResponse(200, req.user, "Current user fetched successfully")
  )
});


const updateAccountDetails = asyncHandler(async (req, res) => {
  const { fullName, email } = req.body;

  if (!fullName || !email) {
    throw new ApiError(400, "required fullName or email");
  }
  const user = await UserModel.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        fullName: fullName,
        email: email,
      },
    },
    { new: true }
  ).select("-password");

  return res
  .status(200)
  .json(
    new ApiResponse(200, {}, "Account updated successfully")
  );
});


const updateUserAvatar = asyncHandler(async (req, res) => {
  const avatarLocalPath = req.file?.path
  if (!avatarLocalPath) {
    throw new ApiError(400, "avbatar file is missing");
  }

  const avatar = await uploadOnCloudinary(avatarLocalPath);

  if(!avatar)
  {
    throw new ApiError(400, "Error while uploading on the cloudinary")
  }

  const user = await UserModel.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        avatar: avatar.url
      },
    },
    { new: true }
  ).select("-password");

  return res.status(200)
  .json(new ApiResponse(200, user, "avatar image updated successfully"))
});

const updateCoverImage = asyncHandler(async (req, res) => {
  const avatarLocalPath = req.file?.path
  if (!avatarLocalPath) {
    throw new ApiError(400, "avbatar file is missing");
  }

  const avatar = await uploadOnCloudinary(avatarLocalPath);

  if(!avatar)
  {
    throw new ApiError(400, "Error while uploading on the cloudinary")
  }

  const user = await UserModel.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        avatar: avatar.url
      },
    },
    { new: true }
  ).select("-password");

  return res.status(200)
  .json(new ApiResponse(200, user, "avatar image updated successfully"))
});


const getUserChannelProfile = asyncHandler(async (req, res) => {
  const { username } = req.params;

  if (!username?.trim()) {
    throw new ApiError(400, "username is missinf");
  }

  const channel = await UserModel.aggregate([
    {
      $match: {
        userName: username?.toLowerCase(),
      },
    },
    {
      $lookup: {
        from: "subscriptions",
        localField: "_id",
        foreignField: "channel",
        as: "subscribers",
      },
    },
    {
      $lookup: {
        from: "subscriptions",
        localField: "_id",
        foreignField: "subscriber",
        as: "subscribedTo",
      },
    },
    {
      $addFields: {
        subscribersCount: {
          $size: "$subscribers", // $suze sirf array ke sath kaam kartha hai samjaye
        },
        channelsSubscribedToCount: {
          $size: "$subscribedTo",
        },
        isSubscribed: {
          $cond: {
            if: { $in: [req.user?._id, "$subscribers.subscriber"] },
            then: true,
            else: false,
          },
        },
      },
    },
    {
      $project: {
        fullName: 1,
        userName: 1,
        email: 1,
        avatar: 1,
        coverImage: 1,
        subscribersCount: 1,
        channelsSubscribedToCount: 1,
        isSubscribed: 1,
      },
    },
  ]);

  if (!channel?.length) {
    throw new ApiError(404, "channel does not exist");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(200, channel[0], "User channel fetched successfully")
    );
});


const getWatchHistory = asyncHandler(async (req, res) => {
  const user = await UserModel.aggregate([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(req.user._id),
      },
    },
    {
      $lookup: {
        from: "videos",
        localField: "watchHistory",
        foreignField: "_id",
        as: "watchHistory",

        pipeline: [
          {
            $lookup: {
              from: "users",
              localField: "owner",
              foreignField: "_id",
              as: "owner",

              pipeline: [
                {
                  $project: {
                    fullName: 1,
                    userName: 1,
                    avatar: 1  
                  },
                },
              ],
            },
          },
          {
            $addFields: {
              owner: { $first: "$owner" },
            },
          },
        ],
      },
    },
  ]);

  return res.status(200)
  .json(
    new ApiResponse(200, user[0]?.watchHistory || [], "watch history fetched successfully")
  );
});


export { 
  registerUser, 
  loginUser, 
  logoutUser, 
  refreshToken,
  changeCurrentPassword,
  getCurrentUser,
  updateAccountDetails,
  updateUserAvatar,
  updateCoverImage,
  getUserChannelProfile,
  getWatchHistory
};
