"""Realistic sample data, with dates relative to the time it's created."""

import random
import unicodedata
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import Connection, insert

from support.sample_data.articles import ARTICLES
from support.sample_data.people import CUSTOMERS, TEAM
from support.sample_data.scenarios import RATING_COMMENTS, SCENARIOS, Scenario
from support.schema import (
    EntryKind,
    Priority,
    Status,
    articles,
    contacts,
    organizations,
    ratings,
    team_members,
    ticket_articles,
    ticket_entries,
    tickets,
)

FIRST_TICKET_NUMBER = 1001
HISTORY_DAYS = 90

# Hours to the first reply and to solving, from docs/intent.md
TARGET_HOURS = {
    Priority.URGENT: (1, 4),
    Priority.HIGH: (4, 24),
    Priority.NORMAL: (8, 72),
    Priority.LOW: (24, 168),
}

# The tickets that aren't solved: priority, status, age in hours, and hours to the first reply.
# The ages put some close to a target and some past one, whatever time the data is created.
UNSOLVED: tuple[tuple[Priority, Status, float, float | None], ...] = (
    (Priority.URGENT, Status.NEW, 0.2, None),
    (Priority.URGENT, Status.NEW, 0.85, None),
    (Priority.HIGH, Status.NEW, 0.5, None),
    (Priority.HIGH, Status.NEW, 3.4, None),
    (Priority.HIGH, Status.NEW, 5.5, None),
    (Priority.NORMAL, Status.NEW, 1, None),
    (Priority.NORMAL, Status.NEW, 3, None),
    (Priority.NORMAL, Status.NEW, 7, None),
    (Priority.NORMAL, Status.NEW, 10, None),
    (Priority.LOW, Status.NEW, 2, None),
    (Priority.LOW, Status.NEW, 9, None),
    (Priority.LOW, Status.NEW, 21, None),
    (Priority.LOW, Status.NEW, 30, None),
    (Priority.URGENT, Status.OPEN, 2.5, 0.4),
    (Priority.URGENT, Status.OPEN, 3.6, 0.7),
    (Priority.URGENT, Status.OPEN, 6, 1.4),
    (Priority.HIGH, Status.OPEN, 2, None),
    (Priority.HIGH, Status.OPEN, 9, 2),
    (Priority.HIGH, Status.OPEN, 22, 3),
    (Priority.HIGH, Status.OPEN, 30, 3.5),
    (Priority.NORMAL, Status.OPEN, 6, None),
    (Priority.NORMAL, Status.OPEN, 20, 5),
    (Priority.NORMAL, Status.OPEN, 40, 4),
    (Priority.NORMAL, Status.OPEN, 66, 6),
    (Priority.NORMAL, Status.OPEN, 90, 11),
    (Priority.LOW, Status.OPEN, 50, 10),
    (Priority.LOW, Status.OPEN, 100, 20),
    (Priority.LOW, Status.OPEN, 155, 18),
    (Priority.LOW, Status.OPEN, 190, 26),
    (Priority.URGENT, Status.WAITING, 3, 0.5),
    (Priority.URGENT, Status.WAITING, 8, 0.8),
    (Priority.HIGH, Status.WAITING, 12, 2),
    (Priority.HIGH, Status.WAITING, 21.5, 1),
    (Priority.HIGH, Status.WAITING, 28, 5),
    (Priority.NORMAL, Status.WAITING, 18, 3),
    (Priority.NORMAL, Status.WAITING, 35, 7),
    (Priority.NORMAL, Status.WAITING, 68, 2),
    (Priority.NORMAL, Status.WAITING, 80, 6),
    (Priority.LOW, Status.WAITING, 30, 8),
    (Priority.LOW, Status.WAITING, 75, 19),
    (Priority.LOW, Status.WAITING, 150, 12),
    (Priority.LOW, Status.WAITING, 180, 20),
)

Row = dict[str, Any]


class TicketStory:
    """One ticket and everything that happened on it."""

    def __init__(
        self, rng: random.Random, scenario: Scenario, subject: str, contact_id: int,
        priority: Priority, created_at: datetime,
    ) -> None:
        self.rng = rng
        self.scenario = scenario
        self.created_at = created_at
        self.assignee_id: int | None = None
        self.entries: list[Row] = []
        self.article_linked_at: datetime | None = None
        self.rating: Row | None = None
        self.ticket: Row = {
            "subject": subject,
            "contact_id": contact_id,
            "priority": priority,
            "status": Status.NEW,
            "assignee_id": None,
            "created_at": created_at,
            "first_answered_at": None,
            "solved_at": None,
        }
        self.add(EntryKind.CUSTOMER, created_at, body=scenario.message)

    def add(self, kind: EntryKind, at: datetime, **values: Any) -> None:
        author_id = None if kind == EntryKind.CUSTOMER else self.assignee_id
        entry = {"body": None, "field": None, "old_value": None, "new_value": None}
        self.entries.append(entry | {"kind": kind, "author_id": author_id, "created_at": at} | values)

    def change(self, field: str, old: str | None, new: str | None, at: datetime) -> None:
        self.add(EntryKind.CHANGE, at, field=field, old_value=old, new_value=new)

    def set_status(self, status: Status, at: datetime) -> None:
        if status != self.ticket["status"]:
            self.change("status", self.ticket["status"], status, at)
            self.ticket["status"] = status
        self.ticket["solved_at"] = at if status == Status.SOLVED else None

    def assign(self, at: datetime) -> None:
        member_id = self.rng.randint(1, len(TEAM))
        self.assignee_id = self.ticket["assignee_id"] = member_id
        self.change("assignee", None, TEAM[member_id - 1], at)
        self.set_status(Status.OPEN, at)

    def maybe_raise_priority(self, at: datetime) -> None:
        """Sometimes the ticket came in one priority lower and the team raised it."""
        levels = list(Priority)
        position = levels.index(self.ticket["priority"])
        if position > 0 and self.rng.random() < 0.15:
            self.change("priority", levels[position - 1], levels[position], at)

    def reply(self, body: str, at: datetime) -> None:
        self.add(EntryKind.REPLY, at, body=body)
        if self.ticket["first_answered_at"] is None:
            self.ticket["first_answered_at"] = at

    def note(self, at: datetime) -> None:
        if self.scenario.note:
            self.add(EntryKind.NOTE, at, body=self.scenario.note)

    def link_article(self, at: datetime) -> None:
        if self.scenario.article and self.rng.random() < 0.75:
            self.article_linked_at = at

    def rate(self, now: datetime) -> None:
        """Most customers rate the answer, and late answers score lower."""
        solved_at: datetime = self.ticket["solved_at"]
        rated_at = solved_at + timedelta(hours=self.rng.uniform(0.3, 30))
        if rated_at >= now or self.rng.random() > 0.85:
            return
        target = timedelta(hours=TARGET_HOURS[self.ticket["priority"]][1])
        late = solved_at - self.created_at > target
        weights = (20, 28, 28, 18, 6) if late else (1, 2, 8, 33, 56)
        score = self.rng.choices((1, 2, 3, 4, 5), weights)[0]
        comment = self.rng.choice(RATING_COMMENTS[score]) if self.rng.random() < 0.7 else None
        self.rating = {"score": score, "comment": comment, "created_at": rated_at}


def tell_unsolved(story: TicketStory, status: Status, reply_hours: float | None, now: datetime) -> None:
    created = story.created_at
    if status == Status.NEW:
        return
    if reply_hours is None:
        story.assign(created + (now - created) * 0.5)
        return
    replied = created + timedelta(hours=reply_hours)
    story.assign(created + (replied - created) * 0.5)
    story.maybe_raise_priority(created + (replied - created) * 0.7)
    story.reply(story.scenario.question, replied)
    story.set_status(Status.WAITING, replied)
    story.link_article(replied)
    if status == Status.OPEN:
        answered = replied + (now - replied) * 0.5
        story.add(EntryKind.CUSTOMER, answered, body=story.scenario.answer)
        story.set_status(Status.OPEN, answered)
        story.note(answered + (now - answered) * 0.5)


def tell_solved(story: TicketStory, now: datetime) -> None:
    rng = story.rng
    created = story.created_at
    reply_target, solve_target = TARGET_HOURS[story.ticket["priority"]]
    # Most are on time, and some are late
    reply_share = rng.uniform(1.05, 1.8) if rng.random() < 0.12 else rng.uniform(0.1, 0.9)
    solve_share = rng.uniform(1.05, 1.7) if rng.random() < 0.14 else rng.uniform(0.3, 0.92)
    replied = created + timedelta(hours=reply_target * reply_share)
    solved = created + timedelta(hours=solve_target * solve_share)
    solved = max(solved, replied + timedelta(hours=reply_target * 0.3))

    story.assign(created + (replied - created) * rng.uniform(0.2, 0.7))
    story.maybe_raise_priority(created + (replied - created) * 0.8)
    story.reply(story.scenario.question, replied)
    story.set_status(Status.WAITING, replied)
    answered = replied + (solved - replied) * rng.uniform(0.2, 0.6)
    story.add(EntryKind.CUSTOMER, answered, body=story.scenario.answer)
    story.set_status(Status.OPEN, answered)
    story.note(answered + (solved - answered) * 0.6)
    story.link_article(solved)
    story.reply(story.scenario.solution, solved)
    story.set_status(Status.SOLVED, solved)
    story.rate(now)


def past_working_time(rng: random.Random, now: datetime) -> datetime:
    """A weekday during the day, long enough ago for even a late ticket to be solved by now."""
    while True:
        day = now - timedelta(days=rng.triangular(13, HISTORY_DAYS - 1, 30))
        if day.weekday() < 5:
            return day.replace(hour=rng.choice((8, 9, 9, 10, 10, 11, 12, 13, 14, 15, 16)),
                               minute=rng.randrange(60), second=rng.randrange(60), microsecond=0)


def recent_time(rng: random.Random, now: datetime, priority: Priority) -> datetime:
    """Within the past two weeks, but long enough ago for even a late ticket to be solved by now."""
    longest = TARGET_HOURS[priority][1] * 1.8 + 1
    return now - timedelta(hours=rng.uniform(longest, 14 * 24))


def build_stories(rng: random.Random, now: datetime, contact_ids: list[tuple[str, list[int]]]) -> list[TicketStory]:
    # Every subject is used once
    unused = [(scenario, subject) for scenario in SCENARIOS for subject in scenario.subjects]
    rng.shuffle(unused)
    customers_with: dict[int, set[int]] = {}

    def choose_contact(scenario: Scenario) -> int:
        """A customer in the right industry who hasn't had this problem already."""
        used = customers_with.setdefault(id(scenario), set())
        possible = [
            position for position, (industry, _) in enumerate(contact_ids)
            if position not in used
            and (scenario.industries is None or industry in scenario.industries)
        ]
        position = rng.choice(possible)
        used.add(position)
        main, *others = contact_ids[position][1]
        return main if rng.random() < 0.65 else rng.choice(others)

    stories = []
    for priority, status, age, reply_hours in UNSOLVED:
        chosen = next(pair for pair in unused if priority in pair[0].priorities)
        unused.remove(chosen)
        scenario, subject = chosen
        created = now - timedelta(hours=age)
        story = TicketStory(rng, scenario, subject, choose_contact(scenario), priority, created)
        tell_unsolved(story, status, reply_hours, now)
        stories.append(story)

    for number, (scenario, subject) in enumerate(unused):
        priority = rng.choice(scenario.priorities)
        # Keep some solved in the past two weeks, so recent weeks aren't only unsolved tickets
        recent = number % 5 == 0 and priority != Priority.LOW
        created = recent_time(rng, now, priority) if recent else past_working_time(rng, now)
        story = TicketStory(rng, scenario, subject, choose_contact(scenario), priority, created)
        tell_solved(story, now)
        stories.append(story)
    return sorted(stories, key=lambda story: story.created_at)


def email_address(name: str, organization: str) -> str:
    def plain(text: str) -> str:
        decomposed = unicodedata.normalize("NFKD", text.replace("&", "and"))
        return "".join(c for c in decomposed if c.isascii() and (c.isalnum() or c == " ")).lower()

    return f"{plain(name).replace(' ', '.')}@{plain(organization).replace(' ', '')}.example"


def insert_sample_data(connection: Connection, now: datetime) -> None:
    """Fill empty tables. The same `now` always gives the same data."""
    rng = random.Random(2024)
    now = now.astimezone()  # Working hours are in the computer's own time zone

    connection.execute(insert(team_members), [{"name": name} for name in TEAM])

    contact_rows: list[Row] = []
    contact_ids: list[tuple[str, list[int]]] = []
    organization_rows = []
    for organization_id, (name, industry, people) in enumerate(CUSTOMERS, start=1):
        organization_rows.append({"id": organization_id, "name": name, "industry": industry})
        ids = []
        for person, job_title in people:
            ids.append(len(contact_rows) + 1)
            contact_rows.append({
                "id": ids[-1],
                "organization_id": organization_id,
                "name": person,
                "job_title": job_title,
                "email": email_address(person, name),
            })
        contact_ids.append((industry, ids))
    connection.execute(insert(organizations), organization_rows)
    connection.execute(insert(contacts), contact_rows)

    article_ids = {}
    article_rows = []
    for article_id, (title, category, body) in enumerate(ARTICLES, start=1):
        article_ids[title] = article_id
        written = now - timedelta(days=rng.uniform(100, 300))
        updated = now - timedelta(days=rng.uniform(5, 95)) if rng.random() < 0.6 else written
        article_rows.append({
            "id": article_id, "title": title, "category": category, "body": body,
            "created_at": written, "updated_at": updated,
        })
    connection.execute(insert(articles), article_rows)

    stories = build_stories(rng, now, contact_ids)
    entry_rows, link_rows, rating_rows = [], [], []
    for number, story in enumerate(stories, start=FIRST_TICKET_NUMBER):
        story.ticket["id"] = number
        entry_rows += [entry | {"ticket_id": number} for entry in story.entries]
        if story.article_linked_at and story.scenario.article:
            link_rows.append({
                "ticket_id": number,
                "article_id": article_ids[story.scenario.article],
                "linked_at": story.article_linked_at,
            })
        if story.rating:
            rating_rows.append(story.rating | {"ticket_id": number})
    connection.execute(insert(tickets), [story.ticket for story in stories])
    connection.execute(insert(ticket_entries), entry_rows)
    connection.execute(insert(ticket_articles), link_rows)
    connection.execute(insert(ratings), rating_rows)
