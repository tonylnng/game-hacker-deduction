import { getCurrentTutorialStep, type TutorialSession } from '../tutorial/tutorialController';

interface TutorialGuideBannerProps {
  session: TutorialSession;
  onSwitchChapter: (chapter: 1 | 2) => void;
  onExitTutorial: () => void;
}

export function TutorialGuideBanner({ session, onSwitchChapter, onExitTutorial }: TutorialGuideBannerProps) {
  const step = getCurrentTutorialStep(session);

  return (
    <div className="hacker-deduct-tutorial-banner">
      <div className="hacker-deduct-tutorial-banner-left">
        <div className="hacker-deduct-tutorial-tags">
          <span className="hacker-deduct-pill-live">🎓 新手實戰教學</span>
          <span className="hacker-deduct-pill-mod">{step.chapterTitle}</span>
        </div>
        <h3>{step.title}</h3>
        <p>{step.instruction}</p>
        <div className="hacker-deduct-tutorial-hint">💡 提示：{step.hint}</div>
      </div>

      <div className="hacker-deduct-tutorial-banner-actions">
        <button
          type="button"
          className={`hacker-deduct-btn ${session.chapter === 1 ? 'hacker-deduct-btn-primary' : 'hacker-deduct-btn-ghost'}`}
          onClick={() => onSwitchChapter(1)}
        >
          第 1 章：黑客
        </button>
        <button
          type="button"
          className={`hacker-deduct-btn ${session.chapter === 2 ? 'hacker-deduct-btn-danger' : 'hacker-deduct-btn-ghost'}`}
          onClick={() => onSwitchChapter(2)}
        >
          第 2 章：臥底
        </button>
        <button type="button" className="hacker-deduct-btn hacker-deduct-btn-ghost" onClick={onExitTutorial}>
          返回大廳
        </button>
      </div>
    </div>
  );
}
