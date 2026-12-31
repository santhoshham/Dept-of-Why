//! Loading and validating the content.
//!
//! Every folder inside `content/` is a topic, and every `.md` file inside it is
//! a question. A topic may have a `topic.toml` with its display name,
//! description and position; without one, the name comes from the first
//! question that introduces the topic, or from the folder name.

use anyhow::{bail, Context, Result};
use pulldown_cmark::{html, CowStr, Event, Options, Parser, Tag, TagEnd};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashSet,
    fs,
    path::{Path, PathBuf},
};

/// Folder names a topic cannot use, because the site has pages at those addresses.
const RESERVED: [&str; 7] = ["about", "admin", "api", "contribute", "interview", "me", "tag"];

/// No content file needs to be bigger than this.
const MAX_FILE_BYTES: u64 = 200 * 1024;

/// The line that separates the question from its answer inside a content file.
const ANSWER_MARKER: &str = "<!-- answer -->";

pub struct Site {
    pub title: String,
    pub tagline: String,
    pub repo: String,
    /// The public address, such as `https://example.com`. Empty until the site
    /// is live; a sitemap is only written when it is set.
    pub url: String,
    /// Changes whenever a file in `static/` changes. Added to the addresses of
    /// scripts and styles so a browser never mixes a new page with old ones.
    pub version: String,
    pub creator: Creator,
    pub ideas: Vec<Idea>,
    pub topics: Vec<Topic>,
}

/// The `[creator]` section of `site.toml`: the founder, on the About page and in the footer.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Creator {
    pub name: String,
    pub role: String,
    /// GitHub username.
    pub github: String,
    /// Why the site exists, one entry per paragraph.
    pub story: Vec<String>,
}

pub struct Topic {
    pub slug: String,
    pub name: String,
    pub description: String,
    pub order: u32,
    pub questions: Vec<Question>,
}

pub struct Question {
    /// `<topic>/<slug>`: the page URL and the key used for progress tracking.
    pub id: String,
    pub topic_name: String,
    pub title: String,
    pub difficulty: Difficulty,
    pub important: bool,
    pub tags: Vec<String>,
    pub author: String,
    /// What a good answer must mention. Used to check a typed answer.
    pub points: Vec<Point>,
    /// Why the question is on the site.
    pub why: Why,
    /// The start of the question as plain text, for search engines and link previews.
    pub summary: String,
    pub question_html: String,
    pub answer_html: String,
    /// Path of the Markdown file inside the repository, for "edit on GitHub" links.
    pub source_path: String,
}

#[derive(Deserialize, Clone, Copy, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Difficulty {
    Easy,
    Medium,
    Hard,
}

impl Difficulty {
    pub fn as_str(self) -> &'static str {
        match self {
            Difficulty::Easy => "easy",
            Difficulty::Medium => "medium",
            Difficulty::Hard => "hard",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Difficulty::Easy => "Easy",
            Difficulty::Medium => "Medium",
            Difficulty::Hard => "Hard",
        }
    }

    fn rank(self) -> u8 {
        match self {
            Difficulty::Easy => 0,
            Difficulty::Medium => 1,
            Difficulty::Hard => 2,
        }
    }
}

impl Site {
    pub fn total_questions(&self) -> usize {
        self.topics.iter().map(|topic| topic.questions.len()).sum()
    }

    /// The questions marked important, taking one from each topic in turn, so
    /// the first few on the home page cover every topic and not just the first.
    pub fn important(&self) -> Vec<&Question> {
        let per_topic: Vec<Vec<&Question>> = self
            .topics
            .iter()
            .map(|topic| topic.questions.iter().filter(|question| question.important).collect())
            .collect();
        let longest = per_topic.iter().map(Vec::len).max().unwrap_or(0);
        (0..longest)
            .flat_map(|round| per_topic.iter().filter_map(move |list| list.get(round).copied()))
            .collect()
    }

    /// Every tag in use with its questions, most used first.
    pub fn tags(&self) -> Vec<(String, Vec<&Question>)> {
        let mut tags: Vec<(String, Vec<&Question>)> = Vec::new();
        for question in self.topics.iter().flat_map(|topic| &topic.questions) {
            for tag in &question.tags {
                match tags.iter_mut().find(|(name, _)| name == tag) {
                    Some((_, list)) => list.push(question),
                    None => tags.push((tag.clone(), vec![question])),
                }
            }
        }
        tags.sort_by(|a, b| b.1.len().cmp(&a.1.len()).then_with(|| a.0.cmp(&b.0)));
        tags
    }

    /// Up to three questions to read next: those sharing the most tags, with
    /// questions from the same topic first when the number is equal.
    pub fn related(&self, to: &Question) -> Vec<&Question> {
        let topic = |q: &Question| q.id.split('/').next().map(str::to_string);
        let mut found: Vec<(usize, bool, &Question)> = self
            .topics
            .iter()
            .flat_map(|topic| &topic.questions)
            .filter(|q| q.id != to.id)
            .map(|q| (q.tags.iter().filter(|tag| to.tags.contains(tag)).count(), topic(q) == topic(to), q))
            .filter(|(shared, _, _)| *shared > 0)
            .collect();
        found.sort_by(|a, b| (b.0, b.1).cmp(&(a.0, a.1)));
        found.into_iter().take(3).map(|(_, _, q)| q).collect()
    }

    /// Everyone who wrote a question, with how many, most first.
    pub fn contributors(&self) -> Vec<(String, usize)> {
        let mut counts: Vec<(String, usize)> = Vec::new();
        for question in self.topics.iter().flat_map(|topic| &topic.questions) {
            match counts.iter_mut().find(|(name, _)| *name == question.author) {
                Some((_, count)) => *count += 1,
                None => counts.push((question.author.clone(), 1)),
            }
        }
        counts.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.to_lowercase().cmp(&b.0.to_lowercase())));
        counts
    }

    /// The three topics with the fewest questions, smallest first.
    pub fn quiet_topics(&self) -> Vec<&Topic> {
        let mut topics: Vec<&Topic> = self.topics.iter().collect();
        topics.sort_by_key(|topic| topic.questions.len());
        topics.truncate(3);
        topics
    }

    /// How full a topic is compared with the biggest one, in percent.
    pub fn fullness(&self, topic: &Topic) -> usize {
        let most = self.topics.iter().map(|t| t.questions.len()).max().unwrap_or(1).max(1);
        topic.questions.len() * 100 / most
    }

    /// GitHub form for people who have a question but no answer to go with it.
    pub fn issue_url(&self) -> String {
        format!("{}/issues/new?template=suggest-question.yml", self.repo)
    }

    /// GitHub form for reporting a mistake. An issue, because GitHub makes
    /// everybody without access copy the whole repository to edit a file.
    pub fn fix_url(&self, question: &Question) -> String {
        // The path only has letters, digits, "-", "/" and ".", so it is safe in a link.
        format!("{}/issues/new?template=fix-answer.yml&path={}", self.repo, question.source_path)
    }
}

/// `site.toml`
#[derive(Deserialize)]
struct Config {
    title: String,
    tagline: String,
    repo: String,
    #[serde(default)]
    url: String,
    creator: Creator,
    #[serde(default)]
    ideas: Vec<Idea>,
}

/// An `[[ideas]]` entry of `site.toml`: a question nobody has written yet.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Idea {
    pub topic: String,
    pub title: String,
    #[serde(skip)]
    pub topic_name: String, // filled in once the topics are known
}

/// `content/<topic>/topic.toml`. The file and every field in it are optional.
#[derive(Deserialize, Default)]
#[serde(deny_unknown_fields)]
struct TopicMeta {
    name: Option<String>,
    description: Option<String>,
    /// Position on the home page; topics without one come last, by name.
    order: Option<u32>,
}

/// One thing a good answer must mention, from a `[[points]]` block in the header.
///
/// `say` is shown to the reader. `words` decides whether a typed answer covers
/// the point: every entry must be found in the answer, and an entry may list
/// alternatives separated by `|`, for example `"lock|mutex|synchronized"`.
#[derive(Deserialize, Serialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Point {
    pub say: String,
    pub words: Vec<String>,
}

/// The shortest line allowed in the `[why]` block. static/contribute.js has the same number.
const WHY_MIN: usize = 10;

/// Why a question deserves its place, from the `[why]` block in the header.
/// No question exists without a reason, so all four parts must be filled in.
#[derive(Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Why {
    /// Why this question exists.
    pub reason: String,
    /// The need or objective of the topic that it covers.
    pub satisfies: String,
    /// What the reader understands or can do afterwards that they could not before.
    pub adds: String,
    /// What would be missing if the question were removed.
    pub importance: String,
}

fn check_why(why: &Why) -> Result<()> {
    let parts = [
        ("reason", &why.reason),
        ("satisfies", &why.satisfies),
        ("adds", &why.adds),
        ("importance", &why.importance),
    ];
    for (position, (name, text)) in parts.iter().enumerate() {
        if text.trim().chars().count() < WHY_MIN {
            bail!("`{name}` in [why] must say something real (at least {WHY_MIN} characters)");
        }
        too_long(&format!("`{name}` in [why]"), text, 300)?;
        if parts[..position].iter().any(|(_, other)| normalise(other) == normalise(text)) {
            bail!("`{name}` in [why] repeats another part; each one answers a different question");
        }
    }
    Ok(())
}

/// The header at the top of every content file, between the `+++` lines.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct FrontMatter {
    title: String,
    difficulty: Difficulty,
    #[serde(default)]
    important: bool,
    #[serde(default)]
    tags: Vec<String>,
    author: String,
    #[serde(default)]
    points: Vec<Point>,
    why: Option<Why>,
    /// Set by a question that introduces a brand-new topic, so one file is
    /// enough to add both. Ignored once the topic has a `topic.toml`.
    topic_name: Option<String>,
    topic_description: Option<String>,
}

struct ParsedFile {
    question: Question,
    topic_name: Option<String>,
    topic_description: Option<String>,
}

/// Reads everything and returns the site, or one error listing every problem found.
pub fn load(root: &Path) -> Result<Site> {
    let config_text = fs::read_to_string(root.join("site.toml")).context("cannot read site.toml")?;
    let config: Config = toml::from_str(&config_text).context("site.toml is not valid")?;

    let mut errors = Vec::new();
    let mut seen_titles = HashSet::new();
    let mut topics = Vec::new();

    for dir in topic_folders(&root.join("content"))? {
        let slug = dir
            .file_name()
            .map(|name| name.to_string_lossy().to_string())
            .unwrap_or_default();
        if !is_slug(&slug) {
            errors.push(format!(
                "content/{slug}: topic folder names may only use lowercase letters, digits and hyphens"
            ));
            continue;
        }
        if RESERVED.contains(&slug.as_str()) {
            errors.push(format!("content/{slug}: this name is used by a page of the site, pick another"));
            continue;
        }
        let meta = match read_topic_meta(&dir) {
            Ok(meta) => meta,
            Err(error) => {
                errors.push(format!("content/{slug}/topic.toml: {error:#}"));
                continue;
            }
        };
        let files = markdown_files(&dir)?;
        if files.is_empty() {
            continue; // a topic with no questions yet is simply not shown
        }

        let mut questions = Vec::new();
        let mut introduced_name = None;
        let mut introduced_description = None;
        for path in files {
            match parse_question(&slug, &path) {
                Ok(parsed) => {
                    if !seen_titles.insert(parsed.question.title.to_lowercase()) {
                        errors.push(format!(
                            "{}: another question already has the title \"{}\"",
                            path.display(),
                            parsed.question.title
                        ));
                    }
                    introduced_name = introduced_name.or(parsed.topic_name);
                    introduced_description = introduced_description.or(parsed.topic_description);
                    questions.push(parsed.question);
                }
                Err(error) => errors.push(format!("{}: {error:#}", path.display())),
            }
        }

        let name = non_empty(meta.name)
            .or(non_empty(introduced_name))
            .unwrap_or_else(|| title_case(&slug));
        let description = non_empty(meta.description)
            .or(non_empty(introduced_description))
            .unwrap_or_default();
        for question in &mut questions {
            question.topic_name = name.clone();
        }
        // Important questions first, then easiest first.
        questions.sort_by_key(|q| (!q.important, q.difficulty.rank(), q.title.to_lowercase()));
        topics.push(Topic {
            slug,
            name,
            description,
            order: meta.order.unwrap_or(u32::MAX),
            questions,
        });
    }

    topics.sort_by(|a, b| {
        a.order
            .cmp(&b.order)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });


    let ideas = open_ideas(config.ideas, &topics, &seen_titles, &mut errors);

    if !errors.is_empty() {
        bail!("{} problem(s) found:\n  - {}", errors.len(), errors.join("\n  - "));
    }

    Ok(Site {
        title: config.title,
        tagline: config.tagline,
        repo: config.repo.trim_end_matches('/').to_string(),
        url: config.url.trim().trim_end_matches('/').to_string(),
        version: static_version(&root.join("static"))?,
        creator: config.creator,
        ideas,
        topics,
    })
}

/// The ideas nobody has written yet. `taken` holds the titles on the site, in lower case.
fn open_ideas(ideas: Vec<Idea>, topics: &[Topic], taken: &HashSet<String>, errors: &mut Vec<String>) -> Vec<Idea> {
    let mut open = Vec::new();
    for mut idea in ideas {
        let Some(topic) = topics.iter().find(|topic| topic.slug == idea.topic) else {
            errors.push(format!("site.toml: the idea \"{}\" uses the topic `{}`, which does not exist", idea.title, idea.topic));
            continue;
        };
        if let Err(error) = too_long("an idea", &idea.title, 120) {
            errors.push(format!("site.toml: {error:#}"));
            continue;
        }
        if !taken.contains(&idea.title.trim().to_lowercase()) {
            idea.topic_name = topic.name.clone();
            open.push(idea);
        }
    }
    open
}

/// A short fingerprint of everything in `static/` (FNV-1a, stable between builds).
fn static_version(dir: &Path) -> Result<String> {
    let mut files: Vec<PathBuf> = fs::read_dir(dir)
        .context("cannot read the static folder")?
        .map(|entry| entry.map(|e| e.path()))
        .collect::<std::io::Result<_>>()?;
    files.sort();
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for file in files.iter().filter(|path| path.is_file()) {
        for byte in fs::read(file)? {
            hash = (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3);
        }
    }
    Ok(format!("{:08x}", hash as u32))
}

fn topic_folders(content_dir: &Path) -> Result<Vec<PathBuf>> {
    let mut folders = Vec::new();
    for entry in fs::read_dir(content_dir).context("cannot read the content folder")? {
        let entry = entry?;
        let kind = entry.file_type()?;
        if kind.is_symlink() {
            bail!("{}: links to other places are not allowed in content/", entry.path().display());
        }
        if kind.is_dir() {
            folders.push(entry.path());
        }
    }
    folders.sort();
    Ok(folders)
}

fn read_topic_meta(dir: &Path) -> Result<TopicMeta> {
    let path = dir.join("topic.toml");
    if !path.exists() {
        return Ok(TopicMeta::default());
    }
    let text = read_text(&path)?;
    toml::from_str(&text).context("file is not valid")
}

/// Reads a content file. Contributions come from strangers, so a file may not
/// be a link to somewhere else on the machine, and may not be huge.
fn read_text(path: &Path) -> Result<String> {
    let info = fs::symlink_metadata(path).context("cannot read file")?;
    if info.file_type().is_symlink() {
        bail!("links to other files are not allowed in content/");
    }
    if info.len() > MAX_FILE_BYTES {
        bail!("file is larger than {} KB", MAX_FILE_BYTES / 1024);
    }
    fs::read_to_string(path).context("cannot read file")
}

fn markdown_files(dir: &Path) -> Result<Vec<PathBuf>> {
    let mut files = Vec::new();
    for entry in fs::read_dir(dir).with_context(|| format!("cannot read {}", dir.display()))? {
        let path = entry?.path();
        if path.extension().is_some_and(|extension| extension == "md") {
            files.push(path);
        }
    }
    files.sort();
    Ok(files)
}

fn parse_question(topic_slug: &str, path: &Path) -> Result<ParsedFile> {
    let slug = path
        .file_stem()
        .and_then(|stem| stem.to_str())
        .context("file name is not valid text")?;
    if !is_slug(slug) {
        bail!("file name may only use lowercase letters, digits and hyphens");
    }

    let raw = read_text(path)?;
    parse_text(topic_slug, slug, &raw)
}

/// Parses the text of one content file. Kept separate from the file reading
/// so it can be tested without touching the disk.
fn parse_text(topic_slug: &str, slug: &str, raw: &str) -> Result<ParsedFile> {
    let after_open = raw
        .trim_start()
        .strip_prefix("+++")
        .context("file must start with a +++ header")?;
    let (header, body) = after_open
        .split_once("\n+++")
        .context("header is missing its closing +++ line")?;
    let front: FrontMatter = toml::from_str(header).context("header is not valid")?;

    let (question, answer) = body
        .split_once(ANSWER_MARKER)
        .with_context(|| format!("missing the `{ANSWER_MARKER}` line between question and answer"))?;

    if front.title.trim().is_empty() {
        bail!("title is empty");
    }
    if front.author.trim().is_empty() {
        bail!("author is empty");
    }
    if question.trim().is_empty() {
        bail!("question text is empty");
    }
    if answer.trim().is_empty() {
        bail!("answer text is empty");
    }
    too_long("title", &front.title, 160)?;
    too_long("author", &front.author, 40)?;
    if front.tags.len() > 8 {
        bail!("at most 8 tags are allowed");
    }
    for tag in &front.tags {
        too_long("a tag", tag, 30)?;
        if !is_slug(tag) {
            bail!("tag `{tag}` may only use lowercase letters, digits and hyphens");
        }
    }
    check_points(&front.points, answer)?;
    let Some(why) = front.why else {
        bail!("missing the [why] block: say why this question belongs here (see CONTRIBUTING.md)");
    };
    check_why(&why)?;
    if let Some(name) = &front.topic_name {
        too_long("topic_name", name, 40)?;
    }
    if let Some(description) = &front.topic_description {
        too_long("topic_description", description, 200)?;
    }

    Ok(ParsedFile {
        question: Question {
            id: format!("{topic_slug}/{slug}"),
            topic_name: String::new(), // filled in once the topic's name is known
            title: front.title.trim().to_string(),
            difficulty: front.difficulty,
            important: front.important,
            tags: front.tags,
            author: front.author.trim().to_string(),
            points: front.points,
            why,
            summary: summary_of(question),
            question_html: markdown_to_html(question),
            answer_html: markdown_to_html(answer),
            source_path: format!("content/{topic_slug}/{slug}.md"),
        },
        topic_name: front.topic_name,
        topic_description: front.topic_description,
    })
}

/// Lowercases text and turns everything that is not a letter or digit into a
/// single space, so "Read-Modify-Write!" and "read modify write" compare equal.
/// The scripts on the site prepare a typed answer in exactly the same way.
pub fn normalise(text: &str) -> String {
    let mut out = String::from(" ");
    for c in text.chars().flat_map(char::to_lowercase) {
        if c.is_alphanumeric() {
            out.push(c);
        } else if !out.ends_with(' ') {
            out.push(' ');
        }
    }
    if !out.ends_with(' ') {
        out.push(' ');
    }
    out
}

/// True if the prepared text contains one of the `|`-separated alternatives,
/// starting at a word boundary ("lock" also finds "locks" and "locking").
fn mentions(prepared: &str, alternatives: &str) -> bool {
    alternatives.split('|').any(|alternative| {
        let wanted = normalise(alternative);
        let wanted = wanted.trim_end();
        wanted.len() > 1 && prepared.contains(wanted)
    })
}

/// Key points are optional, but when present they must be usable: a sensible
/// number of them, and each one findable in the site's own answer. That last
/// rule stops a point from asking for words the answer never uses.
fn check_points(points: &[Point], answer: &str) -> Result<()> {
    if points.is_empty() {
        return Ok(());
    }
    if !(3..=6).contains(&points.len()) {
        bail!("give between 3 and 6 key points, found {}", points.len());
    }
    let prepared = normalise(answer);
    for point in points {
        if point.say.trim().is_empty() {
            bail!("a key point has an empty `say`");
        }
        too_long("a key point", &point.say, 200)?;
        if !(1..=4).contains(&point.words.len()) {
            bail!("key point `{}` needs between 1 and 4 entries in `words`", point.say);
        }
        for entry in &point.words {
            if entry.split('|').any(|alternative| normalise(alternative).trim().is_empty()) {
                bail!("key point `{}` has an empty entry in `words`", point.say);
            }
            if !mentions(&prepared, entry) {
                bail!("key point `{}`: the answer itself never says `{entry}`", point.say);
            }
        }
    }
    Ok(())
}

/// The first couple of sentences of the question as plain text.
fn summary_of(markdown: &str) -> String {
    let mut text = String::new();
    for event in Parser::new(markdown) {
        match event {
            Event::Text(part) | Event::Code(part) => text.push_str(&part),
            // Only the end of a block separates words; the end of bold or a link does not.
            Event::SoftBreak
            | Event::HardBreak
            | Event::End(TagEnd::Paragraph | TagEnd::Heading(_) | TagEnd::Item | TagEnd::CodeBlock) => text.push(' '),
            _ => {}
        }
    }
    let text = text.split_whitespace().collect::<Vec<_>>().join(" ");
    if text.chars().count() <= 160 {
        return text;
    }
    let cut: String = text.chars().take(157).collect();
    format!("{}...", cut.trim_end())
}

fn too_long(field: &str, value: &str, limit: usize) -> Result<()> {
    if value.chars().count() > limit {
        bail!("{field} is longer than {limit} characters");
    }
    Ok(())
}

fn is_slug(text: &str) -> bool {
    !text.is_empty()
        && text.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
}

fn non_empty(value: Option<String>) -> Option<String> {
    value.map(|text| text.trim().to_string()).filter(|text| !text.is_empty())
}

/// `system-design` becomes `System Design`.
fn title_case(slug: &str) -> String {
    slug.split('-')
        .filter(|word| !word.is_empty())
        .map(|word| {
            let mut letters = word.chars();
            match letters.next() {
                Some(first) => first.to_uppercase().chain(letters).collect::<String>(),
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

/// Converts Markdown to HTML. Contributions come from strangers, so two things
/// are neutralised here: raw HTML is shown as plain text instead of being
/// passed through, and links or images that point at anything other than a
/// normal web address are replaced with `#`.
fn markdown_to_html(markdown: &str) -> String {
    let options = Options::ENABLE_TABLES | Options::ENABLE_STRIKETHROUGH;
    let parser = Parser::new_ext(markdown, options).map(|event| match event {
        Event::Html(raw) | Event::InlineHtml(raw) => Event::Text(raw),
        Event::Start(Tag::Link { link_type, dest_url, title, id }) => Event::Start(Tag::Link {
            link_type,
            dest_url: safe_url(dest_url, false),
            title,
            id,
        }),
        Event::Start(Tag::Image { link_type, dest_url, title, id }) => Event::Start(Tag::Image {
            link_type,
            dest_url: safe_url(dest_url, true),
            title,
            id,
        }),
        other => other,
    });
    let mut output = String::new();
    html::push_html(&mut output, parser);
    output
}

fn safe_url(url: CowStr<'_>, image: bool) -> CowStr<'_> {
    if is_safe_url(&url, image) {
        url
    } else {
        CowStr::Borrowed("#")
    }
}

/// Links may go to http(s), mailto, or a path on this site. Images may only be
/// a path on this site: a picture hosted elsewhere would let that host see
/// every reader, and swap the picture after it was approved. Anything else
/// with a scheme (`javascript:`, `data:` and so on) is refused.
fn is_safe_url(url: &str, image: bool) -> bool {
    let lower = url.trim().to_ascii_lowercase();
    if image {
        return !lower.contains(':') && !lower.starts_with("//");
    }
    lower.starts_with("https://") || lower.starts_with("http://") || lower.starts_with("mailto:") || !lower.contains(':')
}

#[cfg(test)]
mod tests {
    use super::*;

    const GOOD: &str = "+++\ntitle = \"A title\"\ndifficulty = \"easy\"\nauthor = \"me\"\n[why]\nreason = \"It exists for a reason.\"\nsatisfies = \"It covers a real need.\"\nadds = \"It adds real understanding.\"\nimportance = \"A gap would be left open.\"\n+++\n\nQuestion?\n\n<!-- answer -->\n\nAnswer.\n";

    fn error_for(raw: &str) -> String {
        match parse_text("topic", "slug", raw) {
            Ok(_) => String::from("no error"),
            Err(error) => format!("{error:#}"),
        }
    }

    #[test]
    fn parses_a_valid_file() {
        let parsed = parse_text("rust", "a-title", GOOD).unwrap();
        assert_eq!(parsed.question.id, "rust/a-title");
        assert_eq!(parsed.question.title, "A title");
        assert_eq!(parsed.question.source_path, "content/rust/a-title.md");
        assert!(parsed.question.answer_html.contains("Answer."));
        assert!(!parsed.question.important);
    }

    #[test]
    fn rejects_broken_files() {
        assert!(error_for("no header").contains("+++ header"));
        assert!(error_for(&GOOD.replace("<!-- answer -->", "")).contains("missing"));
        assert!(error_for(&GOOD.replace("Answer.", "")).contains("answer text is empty"));
        assert!(error_for(&GOOD.replace("Question?", "")).contains("question text is empty"));
        assert!(error_for(&GOOD.replace("\"easy\"", "\"simple\"")).contains("header is not valid"));
        assert!(error_for(&GOOD.replace("author = \"me\"", "author = \"me\"\nextra = 1")).contains("header is not valid"));
        assert!(error_for(&GOOD.replace("A title", " ")).contains("title is empty"));
    }

    #[test]
    fn raw_html_is_shown_as_text() {
        let html = markdown_to_html("<script>alert(1)</script>\n\nhi <img src=x onerror=alert(1)> <b>bold</b>");
        assert!(!html.contains("<script"), "{html}");
        assert!(!html.contains("<img"), "{html}");
        assert!(!html.contains("<b>"), "{html}");
        assert!(html.contains("&lt;script"), "{html}");
    }

    #[test]
    fn script_links_are_neutralised() {
        let attacks = [
            "[x](javascript:alert(1))",
            "[x](JaVaScRiPt:alert(1))",
            "[x](  javascript:alert(1))",
            "[x](javascript&#58;alert(1))",
            "<javascript:alert(1)>",
            "[x](vbscript:msgbox(1))",
            "[x](data:text/html;base64,PHNjcmlwdD4=)",
            "![x](javascript:alert(1))",
            "[x]: javascript:alert(1)\n\n[x]",
        ];
        for attack in attacks {
            let html = markdown_to_html(attack).to_lowercase();
            assert!(!html.contains("href=\"javascript"), "{attack} -> {html}");
            assert!(!html.contains("src=\"javascript"), "{attack} -> {html}");
            assert!(!html.contains("href=\"vbscript"), "{attack} -> {html}");
            assert!(!html.contains("href=\"data:"), "{attack} -> {html}");
        }
    }

    #[test]
    fn images_must_be_on_this_site() {
        assert!(markdown_to_html("![x](http://tracker.example/p.gif)").contains("src=\"#\""));
        assert!(markdown_to_html("![x](//tracker.example/p.gif)").contains("src=\"#\""));
        assert!(markdown_to_html("![x](https://example.com/p.png)").contains("src=\"#\""));
        assert!(markdown_to_html("![x](/img/p.png)").contains("src=\"/img/p.png\""));
    }

    #[test]
    fn key_points_must_be_findable_in_the_answer() {
        let file = |words: &str| {
            format!(
                "+++\ntitle = \"T\"\ndifficulty = \"easy\"\nauthor = \"a\"\n\
                 [[points]]\nsay = \"one\"\nwords = [{words}]\n\
                 [[points]]\nsay = \"two\"\nwords = [\"lock|mutex\"]\n\
                 [[points]]\nsay = \"three\"\nwords = [\"atomic\"]\n[why]\nreason = \"It exists for a reason.\"\nsatisfies = \"It covers a real need.\"\nadds = \"It adds real understanding.\"\nimportance = \"A gap would be left open.\"\n+++\nQ\n<!-- answer -->\n\
                 It is a Race-Condition: use a mutex, or an atomic counter.\n"
            )
        };
        let good = parse_text("os", "q", &file("\"race condition\"")).unwrap();
        assert_eq!(good.question.points.len(), 3);
        assert!(parse_text("os", "q", &file("\"deadlock\"")).is_err());
    }

    #[test]
    fn every_question_must_say_why_it_exists() {
        let start = GOOD.find("[why]").unwrap();
        let end = GOOD.rfind("+++").unwrap();
        assert!(error_for(&format!("{}{}", &GOOD[..start], &GOOD[end..])).contains("missing the [why] block"));
        assert!(error_for(&GOOD.replace("It covers a real need.", "Useful.")).contains("`satisfies` in [why]"));
        assert_eq!(error_for(&GOOD.replace("It covers a real need.", "Memory use")), "no error"); // short is fine
        assert!(error_for(&GOOD.replace("It covers a real need.", "It exists for a REASON!")).contains("repeats another part"));
        assert!(error_for(&GOOD.replace("importance", "other")).contains("header is not valid"));
    }

    #[test]
    fn ideas_need_a_real_topic_and_go_away_once_written() {
        let topics = [Topic { slug: "git".into(), name: "Git".into(), description: String::new(), order: 1, questions: Vec::new() }];
        let idea = |topic: &str, title: &str| Idea { topic: topic.into(), title: title.into(), topic_name: String::new() };
        let taken = HashSet::from(["already here?".to_string()]);
        let mut errors = Vec::new();
        let open = open_ideas(vec![idea("git", "Already HERE?"), idea("git", "New?"), idea("nope", "Lost?")], &topics, &taken, &mut errors);
        assert_eq!(open.len(), 1);
        assert_eq!((open[0].title.as_str(), open[0].topic_name.as_str()), ("New?", "Git"));
        assert!(errors.len() == 1 && errors[0].contains("`nope`, which does not exist"));
    }

    #[test]
    fn answers_are_compared_without_case_or_punctuation() {
        assert_eq!(normalise("Read-Modify-Write!"), " read modify write ");
        assert!(mentions(&normalise("It uses locks."), "semaphore|lock"));
        assert!(!mentions(&normalise("A clock ticks."), "lock"));
    }

    #[test]
    fn summary_is_plain_text() {
        assert_eq!(summary_of("Two threads call `count++`.\n\nWhat **happens**?"), "Two threads call count++. What happens?");
    }

    #[test]
    fn oversized_fields_are_rejected() {
        let long_title = format!("+++\ntitle = \"{}\"\ndifficulty = \"easy\"\nauthor = \"a\"\n[why]\nreason = \"It exists for a reason.\"\nsatisfies = \"It covers a real need.\"\nadds = \"It adds real understanding.\"\nimportance = \"A gap would be left open.\"\n+++\nQ\n<!-- answer -->\nA\n", "x".repeat(200));
        assert!(parse_text("rust", "q", &long_title).is_err());
    }

    #[test]
    fn normal_links_survive() {
        assert!(markdown_to_html("[docs](https://doc.rust-lang.org/)").contains("href=\"https://doc.rust-lang.org/\""));
        assert!(markdown_to_html("[mail](mailto:a@example.com)").contains("href=\"mailto:a@example.com\""));
        assert!(markdown_to_html("[next](/rust/string-vs-str/)").contains("href=\"/rust/string-vs-str/\""));
    }

    #[test]
    fn slugs_and_names() {
        assert!(is_slug("how-hashmap-works-2"));
        assert!(!is_slug("How-Hashmap"));
        assert!(!is_slug("../etc"));
        assert!(!is_slug("a b"));
        assert!(!is_slug(""));
        assert_eq!(title_case("system-design"), "System Design");
    }
}
