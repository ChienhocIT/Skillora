"use client";

import { useEffect } from "react";

import { trackPupils } from "@/lib/motion";

export function PupilTracker() {
  useEffect(() => trackPupils(), []);
  return null;
}
