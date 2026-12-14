import { hashSync } from "bcryptjs";

export const users = [
  {
    name: "Budi Santoso (Admin Pasar)",
    email: "admin@admin.com",
    password: hashSync("123456", 10),
    isAdmin: true,
  },
  {
    name: "Siti Aminah (Pengelola Kios)",
    email: "side@admin.com",
    password: hashSync("123456", 10),
    isAdmin: true,
  },
  {
    name: "Hendra Wijaya",
    email: "mscott28@gmail.com",
    password: hashSync("123456", 10),
    isAdmin: true,
  },
  {
    name: "Dewi Lestari",
    email: "ollbash4@yahoo.com",
    password: hashSync("123456", 10),
    isAdmin: false,
  },
  {
    name: "Ahmad Fauzi",
    email: "leocarter3@gmail.com",
    password: hashSync("123456", 10),
    isAdmin: false,
  },
  {
    name: "Rina Kurniawan",
    email: "haley_lehner@hotmail.com",
    password: hashSync("123456", 10),
    isAdmin: false,
  },
  {
    name: "Putri Wulandari",
    email: "calista71@yahoo.com",
    password: hashSync("123456", 10),
    isAdmin: false,
  },
];
