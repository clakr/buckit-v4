import { notFound } from "@tanstack/react-router";

/** Reads what the server answers to someone who is signed in. */
export const read = async (address: string) => {
  const response = await fetch(address);
  // The session ended while the page was open.
  if (response.status === 401) window.location.assign("/sign-in");
  if (response.status === 404) throw notFound();
  if (!response.ok) throw new Error(`${address} answered with ${response.status}`);
  return response.json();
};
