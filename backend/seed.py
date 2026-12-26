"""Reset the database to the sample data, after asking. Run it with `npm run seed`."""

from support.database import database_path, open_database, reset_database


def main() -> None:
    path = database_path()
    print(f"This replaces every ticket and article in {path} with the sample data.")
    try:
        answer = input("Type yes to continue: ")
    except (EOFError, KeyboardInterrupt):
        answer = ""
        print()
    if answer.strip().lower() not in ("y", "yes"):
        print("Nothing was changed.")
        return
    engine = open_database(path)
    reset_database(engine)
    engine.dispose()
    print("Done. Refresh the browser if Support is open.")


if __name__ == "__main__":
    main()
