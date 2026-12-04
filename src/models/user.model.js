import mongoose, {Schema} from "mongoose";

const userSchema = new Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true // for making searching field optimal 
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    avatar: {
      type: String, // cloundinary url
      required: [true, "Password is required"]
    },
    coverImage: {
      type: String, //cloundinary url
    },
    watchHistory: [
      {
        type: Schema.Types.ObjectId,
        ref: "Video"
      }
    ],
    password: {
      type: String, 
      required: [true, 'Password is required'] //custom field message 
    },
    refreshToken: {
      type: String
    }
  },
  {
    timestamps: true
  }
)

//this user can connect direct to the ddatabase it is created using mongoose 
export const User = mongoose.model("User", userSchema)