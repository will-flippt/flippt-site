"use server";

import { redirect } from "next/navigation";
import { logIn, logOut } from "@/lib/auth";

export async function login(form: FormData) {
  redirect((await logIn(String(form.get("password") ?? ""))) ? "/dashboard" : "/login?wrong=1");
}

export async function logout() {
  await logOut();
  redirect("/login");
}
