import { Link } from "react-router";
import { Message } from "./Message";

export function NotFoundPage() {
  return (
    <Message title="Page not found">
      <p>
        There's nothing at this address. Go to <Link to="/">the ticket list</Link>.
      </p>
    </Message>
  );
}
