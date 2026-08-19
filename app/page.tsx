"use client";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { authClient } from "@/lib/auth-client";
import Image from "next/image";

export default function Home() {
  const {data:session} = authClient.useSession()

  console.log(session)

  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
     <Button>
      Click me
     </Button>
     <ThemeToggle/>
     <Button onClick={() => authClient.signOut()}>
      Sign Out
     </Button>
    </div>
  );
}
