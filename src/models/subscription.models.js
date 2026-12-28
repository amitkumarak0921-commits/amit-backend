import mongoose, {Schema} from "mongoose";


const subscriptionSchema = new Schema({
    subscriber: {
      type: Schema.Types.ObjectId, //one who is subscribing
      ref: "UserModel"
    },
    channel: {
      type: Schema.Types.ObjectId, //one to whom 'subscriber' is subscribing
      ref: "UserModel"
    }
},
{ 
  timestamps: true,
});

export const Subscription = mongoose.model("Subscription", subscriptionSchema);