import { Router } from "express";
import { registerUser, loginUser, logoutUser, refreshToken, changeCurrentPassword, getCurrentUser, updateAccountDetails,updateUserAvatar,updateCoverImage,getUserChannelProfile,getWatchHistory } from "../controllers/user.controller.js";
import { upload } from "../middleware/multer.middleware.js";
import { verifyJWT } from "../middleware/auth.middleware.js"
import { verify } from "jsonwebtoken";

const userRouter = Router();
userRouter.route("/register").post(
  upload.fields([
    {
      name: "avatar",
      maxCount: 1
    },
    {
      name: "coverImage",
      maxCount: 1
    }
  ]),
  registerUser);

  userRouter.route("/login").post(loginUser);

  userRouter.route("/logout").post(verifyJWT, logoutUser);

  userRouter.route("/refresh-token").post(refreshToken)

  userRouter.route("/changePassword").post(verifyJWT, changeCurrentPassword);

  userRouter.route("/get-me").get(verifyJWT, getCurrentUser);

  userRouter.route("/updateAccount").post(verifyJWT, updateAccountDetails)

  userRouter.route("/updateAvatar").patch(verifyJWT, upload.single("avatar"), updateUserAvatar);

  userRouter.route("/updateCoverImage").patch(verifyJWT, upload.single("coverImage"), updateCoverImage);

  userRouter.route("/c/:username").get(verifyJWT, getUserChannelProfile);

  userRouter.route("/history").get(verifyJWT, getWatchHistory)
export default userRouter; 