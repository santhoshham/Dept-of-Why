# Putting the site live on Netlify

A guide for the owner of the site. It is free, and you do it once.

## 1. Make the `live` branch

On GitHub open **Actions**, choose **Go live**, and press **Run workflow**. This makes the branch `live`, which holds what readers see.

## 2. Connect Netlify

1. Sign up at https://app.netlify.com with your GitHub account, and turn on two-factor login.
2. Choose **Add new project**, then **Import an existing project**, then GitHub. Give Netlify access to **this repository only**.
3. As the branch to deploy, choose **`live`**, not `main`. This matters: with `main`, every approved question would be published at once.
4. Leave the build settings as they are. They come from `netlify.toml`.
5. Press Deploy. The first build takes a few minutes, because it compiles the Rust program.
6. Under the project's domain settings, change the name to something like `deptofwhy`, if it is free.

Then set `url` in `site.toml` to the address, without a slash at the end. That also makes the list of pages for search engines.

## How it works afterwards

1. You approve a question on GitHub, as described below. The live site does not change yet.
2. Every third day at about 9:00 in India, everything approved goes live together.
3. An important question can go at once: Actions, Go live, **Run workflow**. This works in a phone browser too.

Your computer can be off. If a build fails, Netlify keeps showing the version before.

## Sending from the site

With a GitHub key, the form on the site opens the issue by itself and visitors need no GitHub account. Without one, the form still works: it ends on GitHub.

**Make the key**

1. On GitHub: your picture, **Settings**, **Developer settings**, **Personal access tokens**, **Fine-grained tokens**, **Generate new token**.
2. Name: `dept-of-why-form`. Expiration: one year. Put a reminder in your calendar.
3. Repository access: **Only select repositories**, and choose this one only.
4. Permissions, Repository permissions: **Issues**, **Read and write**. Nothing else.
5. Generate it and copy it. GitHub shows it only once. Never paste it into a file, a chat or an issue.

**Give it to Netlify**

1. In your project: **Project configuration**, **Environment variables**, add a variable.
2. Key: `ISSUE_TOKEN`. Tick **Contains secret values**. Paste the key as the value for **Production** only, and leave the other deploy contexts empty.
3. It is used from the next publish on: Actions, Go live, or **Trigger deploy** in Netlify.

**Good to know**

- One visitor can send five questions a minute, and it stops when 30 are waiting for you. Then the form ends on GitHub instead.
- These issues have the label `from-the-site`. A robot comment tells you about each one, because GitHub does not notify you about issues made with your own key.
- Sending stopped working? The key has probably expired. Make a new one and replace the value.
- If the key ever leaks, delete it on the same GitHub page. It can only write issues in this repository.

## Approving a question

Questions from the form on the site arrive as issues with the label `new-question`.

1. Read the issue. If it does not fit, close it.
2. If it fits, add the label `approved`. This works in a phone browser too.
3. After a few minutes a pull request appears. Merge it.

If the file has a mistake, a comment on the issue says what it is and the label is taken off again. Once the text is corrected, add the label again.

Issues with the label `question-suggestion` are questions without an answer. They never become a pull request. Write the answer yourself with the form on the site, or leave the issue open for someone else.

Issues with the label `fix` report a mistake in an answer. Correct it with the Edit link in `/admin/`, then close the issue.

This needs one setting, under Settings, Actions, General: **Allow GitHub Actions to create and approve pull requests**.

## Good to know

- **Free limits:** Netlify's free plan has 300 credits a month, and each publish costs 15. Every third day is about 10 publishes, or 150 credits. The rest is for visitors and for extra publishes. When the credits run out, the site pauses until the next month.
- **Removing a bad question** on Netlify means deleting its file on GitHub, merging, and pressing Run workflow. `/admin/` on the site has a Delete link for every question. GitHub only lets you use it, not strangers.
- **Hide now, the announcement and the question of the day** need the live part on Cloudflare. That is the next level, described in [go-live.md](go-live.md). Until then those controls stay hidden and everything else works.
- GitHub pauses the schedule when a public repository has no activity for 60 days. You can switch it on again on the Actions page.
- If a change to a file in `.github/workflows` ever makes Go live fail, move it by hand from a computer: `git fetch && git push origin origin/main:live`.
