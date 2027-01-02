import { notFound } from "@tanstack/react-router";

/** For a read from the server: the session may have ended while the page was open. */
export const signInAgainIfRefused = (status: number | undefined) => {
  if (status === 401) window.location.assign("/sign-in");
};

/** Reads what the server answers to someone who is signed in. */
export const read = async (address: string) => {
  const response = await fetch(address);
  signInAgainIfRefused(response.status);
  if (response.status === 404) throw notFound();
  if (!response.ok) throw new Error(`${address} answered with ${response.status}`);
  return response.json();
};
