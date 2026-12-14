import { connect, connection, set } from "mongoose";

export const isDBConnected = () => connection.readyState === 1;

export const connectDB = async () => {
  set("bufferCommands", false);

  if (!process.env.MONGO_URI) {
    console.warn(
      " ⚠️  MONGO_URI not set — running with in-memory fallback store".yellow
    );
    return;
  }

  try {
    const con = await connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      useCreateIndex: true,
      useFindAndModify: false,
      serverSelectionTimeoutMS: 2000,
    });
    console.log(
      ` MongoDB Connected: `.inverse.green + ` ${con.connection.host}`
    );
  } catch (error: any) {
    console.warn(
      ` ⚠️  MongoDB not connected (${error?.message || "offline"}) — using in-memory fallback store`
        .yellow
    );
  }
};
