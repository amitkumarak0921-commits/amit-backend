import asyncHandler from "../utils/asyncHandler.js";
import {UserModel} from "../models/user.model.js"
import jwt from "jsonwebtoken"
import { ApiError } from "../utils/ApiError.js";


const verifyJWT = asyncHandler(async (req, _, next) => {
  try {
    const token = req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ", "")

    if (!token)
    {
      throw new ApiError(401, "Unauthorized request")
    }
    console.log(token);
    const decodedToken = jwt.verify(token, process.env.JWT_SECRET);

    const user = await UserModel.findById(decodedToken?._id).select("-password -refreshToken")

    if(!user)
    {
      throw new ApiError(401, "Invalid access token")
    }
    req.user = user;
    next();
  } catch (error) {
    throw new ApiError(401, error?.message || "Invalid access token");
  } 
})

export { verifyJWT };