import { z } from "zod";
import { ImageProblem } from "@/modules/media/images";
import { StoreProblem } from "./service";

export interface FormState {
  error?: string;
  fields?: Record<string, string>;
  values?: Record<string, string>;
  ok?: string;
  id?: string;
  photoId?: string;
}

export const text = (max: number, tooLong: string) => z.string().trim().max(max, tooLong);
export const values = (form: FormData) =>
  Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === "string" && !e[0].startsWith("$")));
export const fieldErrors = (error: z.ZodError) => Object.fromEntries(error.issues.map((i) => [String(i.path[0]), i.message]));
export const photo = (form: FormData, name: string) => {
  const file = form.get(name);
  return file instanceof File && file.size > 0 ? file : null;
};

/** Turns an expected problem into a message. Anything else is a real fault and is left to surface. */
export async function attempt(form: FormData, work: () => Promise<FormState | void>): Promise<FormState> {
  try {
    return (await work()) ?? {};
  } catch (error) {
    if (error instanceof StoreProblem || error instanceof ImageProblem) return { error: error.message, values: values(form) };
    throw error;
  }
}
