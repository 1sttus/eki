import { auth } from "@/modules/accounts/auth";

const handler = (request: Request) => auth().handler(request);
export { handler as GET, handler as POST };
