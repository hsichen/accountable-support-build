"""The sample knowledge base articles. Scenarios link to them by title."""

# Title, category, body
ARTICLES: tuple[tuple[str, str, str], ...] = (
    ("Why booking confirmations don't arrive", "Bookings", """\
Confirmation emails leave the booking system within a minute. When a customer says theirs didn't arrive, it was usually filtered as spam or sent to a mistyped address.

1. Open the booking and check the email address.
2. Look at the message log at the bottom of the booking. "Delivered" means the customer's mail provider accepted it.
3. Ask the customer to look in their spam folder and add your booking address to their contacts.
4. Use Resend confirmation to send another copy.

If several customers are affected on the same day, contact support so we can check the sending domain."""),
    ("Set opening hours and closed days", "Bookings", """\
Opening hours decide which times customers can book online. They are set for each location.

1. Go to Settings, then Locations, and choose the location.
2. Under Opening hours, set the times for each day of the week.
3. Under Closed days, add public holidays and any other days you are shut.
4. Save. Online booking updates within five minutes.

Bookings that already exist on a closed day stay in place, so contact those customers yourself."""),
    ("Stop double bookings", "Bookings", """\
A double booking happens when two bookings use the same room, table or person at the same time. The usual cause is a resource with a capacity above one, or a calendar that syncs too slowly.

1. Go to Settings, then Resources, and check that the capacity is right.
2. Turn on Block overlapping bookings.
3. If you connect an outside calendar, check that it last synced within the past 15 minutes.

Move one of the bookings to a free time, and the customer gets an updated confirmation."""),
    ("Connect a calendar to the booking system", "Bookings", """\
You can connect Google Calendar or Outlook, so bookings show in the calendar your team already uses.

1. Go to Settings, then Calendars, and choose Connect.
2. Sign in with the account that owns the calendar and allow access.
3. Pick the calendar to use for each person or room.

A connection stops when the account's password changes. Choose Reconnect and sign in again to restart it."""),
    ("Refund an online order", "Online ordering", """\
You can refund all or part of an order for up to 90 days after payment.

1. Open the order and choose Refund.
2. Pick the items to refund, or enter an amount.
3. Add a reason, which shows on the customer's receipt.
4. Confirm.

The money reaches the customer's card in 3 to 5 working days. If the refund button is greyed out, the payment hasn't settled yet, so try again the next day."""),
    ("When a card payment fails at checkout", "Online ordering", """\
Most failed payments are declined by the customer's bank. The order page shows the reason.

"Declined by bank" means the customer should call their bank or use another card. "Check not completed" means they closed the page before approving the payment with their bank.

If every payment fails, check that your payment account is active under Settings, then Payments. An expired identity check on the payment account stops all payments until it is renewed."""),
    ("Keep stock levels right in your online shop", "Online ordering", """\
Stock goes down when an order is paid and goes back up when it is cancelled or refunded.

1. Go to Products and open the product.
2. Under Stock, enter the number you have and turn on Stop selling at zero.
3. For many products at once, export the stock file, change the numbers and import it again.

Keep the product codes in the file as they are. A changed code is treated as a new product."""),
    ("Change delivery areas and charges", "Online ordering", """\
Delivery areas are lists of postcodes, each with its own charge and minimum order.

1. Go to Settings, then Delivery.
2. Open an area, or choose Add area.
3. Enter the postcodes, the charge and the minimum order.
4. Save, then place a test order with a postcode in the area.

If a postcode is in two areas, the customer pays the lower charge."""),
    ("Help a patient sign in to the portal", "Patient portal", """\
Patients sign in with the email address on their record and a code sent to their phone.

1. Open the patient's record and check the email address and mobile number.
2. Choose Send new invitation. The link in it works for 48 hours.
3. If the account is locked after five wrong tries, choose Unlock.

Confirm the patient's identity before you change their contact details, in line with your practice's policy."""),
    ("Share documents and results with patients", "Patient portal", """\
Documents show in the portal once they are filed on the patient's record and marked as shared.

1. Open the patient's record and go to Documents.
2. Choose the document and turn on Share with patient.
3. The patient gets an email saying there is something new to read. The email doesn't include any medical details.

PDF files up to 20 MB can be shared. Scan large documents in black and white to keep them small."""),
    ("Fix a slow or unreliable connection", "Networks", """\
Start by finding out whether the problem affects one device, one room or the whole site.

1. Try the same thing on a second device.
2. Plug a laptop into the router with a cable. If that is fast, the problem is the Wi-Fi.
3. Restart the router: turn it off, wait 30 seconds and turn it on. It takes about five minutes to come back.
4. Check the internet provider's status page for a local fault.

Tell support which steps you tried, and we can pick up from there."""),
    ("Set up guest Wi-Fi", "Networks", """\
Guest Wi-Fi gives visitors internet access and keeps them away from your own computers, printers and files.

We set up the guest network for you as part of a support plan. Tell us the name you want, whether it needs a password and whether it should turn off outside opening hours.

To change the guest password yourself, open the network app, choose Guest, then Change password. Devices already connected have to join again."""),
    ("Connect to the office network from home", "Networks", """\
The VPN app connects your laptop to the office network over a secure link.

1. Open the VPN app and choose your office.
2. Sign in with your work email address and password.
3. Approve the sign-in on your phone.

If it says the connection timed out, check that your home internet works and try again. If it says your certificate has expired, contact support for a new one."""),
    ("Add or remove a user", "Accounts and plans", """\
Administrators can add and remove users in any of our systems.

1. Go to Settings, then Users.
2. To add someone, choose Invite user, enter their email address and pick a role.
3. To remove someone, open their name and choose Deactivate. Their past work is kept.

Deactivate leavers on their last day. A deactivated user stops counting towards your plan from the next bill."""),
    ("What your support plan covers", "Accounts and plans", """\
Every plan includes help by email and phone, software updates and daily backups.

The Standard plan covers up to 25 users. The Plus plan covers up to 100 users and includes a yearly review of your network. Visits to your site are included in Plus and charged by the hour on Standard.

You can move to a different plan at any time. The new price starts on your next monthly bill, and we confirm it in writing before anything changes."""),
)
