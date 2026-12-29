"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { KeyMenu } from "../Keys";
import { Playground } from "./playground";

const Journal = dynamic(() => import("../Journal"), { ssr: false });
export default function Demo() {
  const [demo] = useState(() => new Playground());
  return (
    <main className="city-app">
      <KeyMenu demo={demo}>
        <Journal user="demo" />
      </KeyMenu>
    </main>
  );
}
