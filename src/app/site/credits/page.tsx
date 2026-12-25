import type { Metadata } from "next";
import { Market, page } from "../parts";

export const metadata: Metadata = { title: "Photo credits" };
export default function Credits() {
  return (
    <Market search>
      <main className={`${page} pt-6 md:pt-10`}>
        <div className="max-w-prose space-y-4 text-lg">
          <h1 className="text-[clamp(2rem,6vw,3.25rem)]">Photo credits</h1>
          <p>Shops marked Demo use product photos from the <a className="link" href="https://amazon-berkeley-objects.s3.amazonaws.com/index.html" rel="noreferrer">Amazon Berkeley Objects dataset</a>, shared under the <a className="link" href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer">Creative Commons Attribution 4.0 licence</a>.</p>
          <p>Credit for the photos and listings goes to Amazon.com. Credit for building the dataset goes to Matthieu Guillaumin, Thomas Dideriksen, Kenan Deng, Himanshu Arora, Jasmine Collins and Jitendra Malik.</p>
          <p>We resized the photos, tinted their backgrounds and saved them in another format. The names, prices and descriptions in the demo shops are ours. Neither Amazon nor the dataset&apos;s builders have anything to do with EKI.</p>
          <p>Photos in every other shop belong to the shop that added them.</p>
        </div>
      </main>
    </Market>
  );
}
