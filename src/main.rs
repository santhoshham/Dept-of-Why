//! Dept of Why: turns the Markdown files in `content/` into a static site in `dist/`.
//!
//!   cargo run -- build   generate the site
//!   cargo run -- check   only validate the content (used on pull requests)

mod content;
mod render;

use std::{env, path::Path, process::ExitCode};

fn main() -> ExitCode {
    let command = env::args().nth(1).unwrap_or_else(|| "build".to_string());
    let root = Path::new(".");

    let result = match command.as_str() {
        "build" => content::load(root).and_then(|site| {
            let pages = render::build(&site, root)?;
            println!("Built {pages} pages into dist/");
            Ok(())
        }),
        "check" => content::load(root).map(|site| {
            println!(
                "Content is valid: {} questions in {} topics",
                site.total_questions(),
                site.topics.len()
            );
        }),
        other => {
            eprintln!("Unknown command `{other}`. Use `build` or `check`.");
            return ExitCode::FAILURE;
        }
    };

    match result {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("error: {error:#}");
            ExitCode::FAILURE
        }
    }
}
