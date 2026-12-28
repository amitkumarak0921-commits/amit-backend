import { Router } from "express";
import { registerUser, loginUser, logoutUser, refreshToken, changeCurrentPassword, getCurrentUser, updateAccountDetails,updateUserAvatar,updateCoverImage } from "../controllers/user.controller.js";
import { upload } from "../middleware/multer.middleware.js";
import { verifyJWT } from "../middleware/auth.middleware.js"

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

  userRouter.route("/changePassword").post(changeCurrentPassword);

  userRouter.route("/get-me").get(verifyJWT, getCurrentUser);

  userRouter.route("/updateAccount").post(updateAccountDetails)

  userRouter.route("/updateAvatar").post(updateUserAvatar);

  userRouter.route("/updateCoverImage").post(updateCoverImage);
export default userRouter; 