import { useState } from 'react'
import Modal from '../Modal/Modal'
import './SiteFooter.css'

const FEEDBACK_URL =
  'https://github.com/nnguyen426/nametendle/issues'

const DONATION_URL =
  'https://ko-fi.com/gogglescat'

function SiteFooter() {
  const [isPrivacyOpen, setIsPrivacyOpen] =
    useState(false)

  return (
    <>
      <footer className="site-footer">
        <button
          type="button"
          className="site-footer-link"
          onClick={() => setIsPrivacyOpen(true)}
        >
          Privacy
        </button>

        <span aria-hidden="true">·</span>

        <a
          className="site-footer-link"
          href={FEEDBACK_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          Feedback
        </a>

        <span aria-hidden="true">·</span>

        <a
          className="site-footer-link"
          href={DONATION_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          Support NameTendle
        </a>
      </footer>

      <Modal
        isOpen={isPrivacyOpen}
        title="Privacy"
        className="privacy-dialog"
        onClose={() => setIsPrivacyOpen(false)}
      >
        <div className="privacy-content">
          <p>
            NameTendle does not require an account
            to play.
          </p>

          <h3>Browser storage</h3>

          <p>
            Your game settings, personal game history
            and streaks are stored locally in your
            browser. A session cookie allows you to
            resume an existing game.
          </p>

          <h3>Gameplay data</h3>

          <p>
            Game sessions, accepted answers, completion
            times and game outcomes are stored on our
            server to support gameplay and community
            statistics. Submitted answers are sent
            to the server for validation.
          </p>

          <h3>Data retention</h3>

          <p>
            Game sessions expire after 24 hours.
            Expired session records are periodically
            removed, while aggregate gameplay
            statistics are retained.
          </p>

          <h3>Technical information</h3>

          <p>
            IP addresses are used to limit excessive
            requests and protect the service from
            abuse. Technical information may also
            be processed in server and hosting logs.
          </p>

          <h3>Your choices</h3>

          <p>
            You can remove locally stored data by
            clearing this website's cookies and site
            storage. Doing so may remove your game
            history, settings, streaks and access to
            your current session.
          </p>

          <h3>Feedback</h3>

          <p>
            Feedback submitted through GitHub is
            subject to GitHub's privacy practices.
            Please do not include personal information
            or session credentials in public issues.
          </p>

          <h3>Donations</h3>

          <p>
            Optional donations are handled through Ko-fi
            and its payment providers. NameTendle does not
            directly collect or store payment information.
            Donations are not required to access any
            gameplay features.
          </p>

          <button
            type="button"
            className="button button--primary button--full-width"
            onClick={() => setIsPrivacyOpen(false)}
          >
            Close
          </button>
        </div>
      </Modal>
    </>
  )
}

export default SiteFooter