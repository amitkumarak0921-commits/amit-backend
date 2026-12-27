import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

//  step1: creating the express app
const app = express();


  //step2: Register middleware(json, cors, cookie, etc)
app.use(
  cors({
    origin: process.env.CORS_ORIGIN,
    credentials: true
  })
);
  
  //  =>parse JSON and put it in req.body()
  app.use(express.json({ limit: "16kb" }));

  //  =>parse form-style and put it in req.body
  app.use(express.urlencoded({ extended: true, limit: "16kb" }));

  //  =>make file available to the browser
  app.use(express.static("public"));

  //  =>for every request parser the cookie and put them on req.cookie
  app.use(cookieParser());


  //step-3: Mouting routes (/auth, /users, ets)

  //  =>ROUTES import
  import userRouter from './routes/user.routes.js'

  //routes declartion 
  app.use("/api/v1/users", userRouter)
export default app;  