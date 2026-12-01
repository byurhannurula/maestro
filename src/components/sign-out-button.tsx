"use client";

import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/auth-client";

export function SignOutButton() {
  async function signOut() {
    await authClient.signOut();
    // Full reload on purpose: drops the player, caches and other client state of the old session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }
  return (
    <Button size="sm" variant="outline" onClick={signOut}>
      <LogOut className="size-4" /> Sign out
    </Button>
  );
}
