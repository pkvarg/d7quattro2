declare namespace App {
  interface Locals {
    /** The signed-in administrator on `/admin` routes. */
    admin?: import("./lib/auth.ts").Admin;
  }
}
