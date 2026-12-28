//! Turning the loaded site into HTML files inside `dist/`.

use crate::content::{Question, Site, Topic};
use anyhow::{Context, Result};
use askama::Template;
use serde::Serialize;
use std::{fs, path::Path};

/// One line of `questions.json`, the list the browser uses for search and quiz mode.
#[derive(Serialize)]
struct IndexEntry<'a> {
    id: &'a str,
    title: &'a str,
    topic: &'a str,
    difficulty: &'static str,
    important: bool,
    tags: &'a [String],
}

#[derive(Template)]
#[template(path = "index.html")]
struct IndexPage<'a> {
    site: &'a Site,
    important: Vec<&'a Question>,
}

#[derive(Template)]
#[template(path = "topic.html")]
struct TopicPage<'a> {
    site: &'a Site,
    topic: &'a Topic,
}

#[derive(Template)]
#[template(path = "question.html")]
struct QuestionPage<'a> {
    site: &'a Site,
    topic: &'a Topic,
    q: &'a Question,
    prev: Option<&'a Question>,
    next: Option<&'a Question>,
    related: Vec<&'a Question>,
    edit_url: String,
}

#[derive(Template)]
#[template(path = "tag.html")]
struct TagPage<'a> {
    site: &'a Site,
    tag: &'a str,
    questions: &'a [&'a Question],
    others: Vec<(&'a str, usize)>,
}

#[derive(Template)]
#[template(path = "contribute.html")]
struct ContributePage<'a> {
    site: &'a Site,
    contributors: usize,
}

#[derive(Template)]
#[template(path = "about.html")]
struct AboutPage<'a> {
    site: &'a Site,
    contributors: Vec<(String, usize)>,
    /// How many titles ask "why".
    whys: usize,
}

#[derive(Template)]
#[template(path = "me.html")]
struct MePage<'a> {
    site: &'a Site,
}

/// The owner's page. It grants nothing itself: its links lead to GitHub, and its
/// live buttons only work on Cloudflare, where the page is behind a login.
#[derive(Template)]
#[template(path = "admin.html")]
struct AdminPage<'a> {
    site: &'a Site,
}

#[derive(Template)]
#[template(path = "not_found.html")]
struct NotFoundPage<'a> {
    site: &'a Site,
}

/// `<topic>/<question>/q.json`: one question with its answer, fetched when
/// a reader checks a typed answer.
#[derive(Serialize)]
struct QuestionData<'a> {
    id: &'a str,
    title: &'a str,
    topic: &'a str,
    difficulty: &'static str,
    question: &'a str,
    answer: &'a str,
    points: &'a [crate::content::Point],
}

/// Writes the whole site and returns how many pages were generated.
pub fn build(site: &Site, root: &Path) -> Result<usize> {
    let dist = root.join("dist");
    if dist.exists() {
        fs::remove_dir_all(&dist).context("cannot clear the dist folder")?;
    }

    let mut pages = 0;
    let index = IndexPage { site, important: site.important() };
    write_page(&dist.join("index.html"), &index.render()?)?;
    pages += 1;

    let contribute = ContributePage { site, contributors: site.contributors().len() };
    write_page(&dist.join("contribute").join("index.html"), &contribute.render()?)?;
    let whys = site
        .topics
        .iter()
        .flat_map(|topic| &topic.questions)
        .filter(|q| q.title.to_lowercase().contains("why"))
        .count();
    let about = AboutPage { site, contributors: site.contributors(), whys };
    write_page(&dist.join("about").join("index.html"), &about.render()?)?;
    write_page(&dist.join("me").join("index.html"), &MePage { site }.render()?)?;
    write_page(&dist.join("admin").join("index.html"), &AdminPage { site }.render()?)?;
    write_page(&dist.join("404.html"), &NotFoundPage { site }.render()?)?;
    pages += 5;

    for topic in &site.topics {
        let topic_dir = dist.join(&topic.slug);
        write_page(&topic_dir.join("index.html"), &TopicPage { site, topic }.render()?)?;
        pages += 1;

        for (position, q) in topic.questions.iter().enumerate() {
            let page = QuestionPage {
                site,
                topic,
                q,
                prev: position.checked_sub(1).and_then(|i| topic.questions.get(i)),
                next: topic.questions.get(position + 1),
                related: site.related(q),
                edit_url: format!("{}/edit/main/{}", site.repo, q.source_path),
            };
            write_page(&dist.join(&q.id).join("index.html"), &page.render()?)?;
            let data = QuestionData {
                id: &q.id,
                title: &q.title,
                topic: &q.topic_name,
                difficulty: q.difficulty.label(),
                question: &q.question_html,
                answer: &q.answer_html,
                points: &q.points,
            };
            write_page(&dist.join(&q.id).join("q.json"), &serde_json::to_string(&data)?)?;
            pages += 1;
        }
    }

    let entries: Vec<IndexEntry> = site
        .topics
        .iter()
        .flat_map(|topic| &topic.questions)
        .map(|q| IndexEntry {
            id: &q.id,
            title: &q.title,
            topic: &q.topic_name,
            difficulty: q.difficulty.label(),
            important: q.important,
            tags: &q.tags,
        })
        .collect();
    write_page(&dist.join("questions.json"), &serde_json::to_string(&entries)?)?;

    // One page per tag, listing every question that carries it.
    let tags = site.tags();
    for (tag, questions) in &tags {
        let others = tags
            .iter()
            .filter(|(name, _)| name != tag)
            .take(24)
            .map(|(name, list)| (name.as_str(), list.len()))
            .collect();
        let page = TagPage { site, tag, questions, others };
        write_page(&dist.join("tag").join(tag).join("index.html"), &page.render()?)?;
        pages += 1;
    }

    // Search engines need the full address of every page, so the sitemap is
    // only written once `url` is set in site.toml.
    if !site.url.is_empty() {
        let mut addresses = vec![String::new(), "contribute/".into(), "about/".into()];
        for topic in &site.topics {
            addresses.push(format!("{}/", topic.slug));
            addresses.extend(topic.questions.iter().map(|q| format!("{}/", q.id)));
        }
        addresses.extend(tags.iter().map(|(tag, _)| format!("tag/{tag}/")));
        let body: String = addresses
            .iter()
            .map(|path| format!("  <url><loc>{}/{}</loc></url>\n", site.url, path))
            .collect();
        let sitemap = format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n{body}</urlset>\n"
        );
        write_page(&dist.join("sitemap.xml"), &sitemap)?;
        write_page(&dist.join("robots.txt"), &format!("User-agent: *\nAllow: /\nSitemap: {}/sitemap.xml\n", site.url))?;
    }

    copy_static(&root.join("static"), &dist)?;
    Ok(pages)
}

fn write_page(path: &Path, html: &str) -> Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::write(path, html).with_context(|| format!("cannot write {}", path.display()))
}

fn copy_static(from: &Path, to: &Path) -> Result<()> {
    for entry in fs::read_dir(from).context("cannot read the static folder")? {
        let path = entry?.path();
        if let (true, Some(name)) = (path.is_file(), path.file_name()) {
            fs::copy(&path, to.join(name))?;
        }
    }
    Ok(())
}
