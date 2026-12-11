# Merry Christmas Carnival

Build a Christmas-themed college carnival web app with an animated, moving front/sign-in page and a blank post-login home page.

Animated Front Page & Intro Flow:

Create a rich, professional, highly edited full-screen animated Christmas background—not static—featuring animated/GIF-style decorated Christmas trees with glowing lights, a flying Santa Claus in the sky, a flying cartwheel in the sky, glowing shooting stars, gently falling snow, and glowing fairy lights with continuous movement.

Display a bold "Merry Christmas" title over the animated scene, then fade smoothly into a festive sign-in/sign-up card with "Sign In" and "Sign Up" buttons while keeping the glowing, animated Christmas background moving smoothly behind it. Keep admins separate (do not include admin roles or admin login on this student sign-up/sign-in flow).

Sign Up View:

Ask only for 4 fields: Name, Email, Year/Batch (year and batch), and Password, plus a "Sign Up" button.

On submit, automatically generate a unique UID and save a student record to Supabase with: uid, name, email, year_batch, password, role set automatically to "student", tickets defaulting to 0, and points defaulting to 0.

After sign-up, navigate to the blank "Home" page.

Sign In View:

Ask only for Email and Password, plus a "Sign In" button.

Check the email and password against Supabase student records; if valid, sign the user in and navigate to the blank "Home" page.

Home Page & Supabase Integration:

Create a blank "Home" page ready for future sections, and set up the Supabase API Connector structure (REST headers/endpoints with fields: uid, name, email, year_batch, password, role, tickets, points) ready for my Supabase Project URL and anon key.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/6dd24b4f-d86c-44d8-9bde-01e019d52455).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
