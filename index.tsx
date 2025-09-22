/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

// For this phase, we don't need the GenAI SDK,
// but we'll keep the import for future phases.
import { GoogleGenAI } from '@google/genai';
import { WORD_LIST } from './words';

class WordleGame {
  private secretWord: string = '';
  private setupView: HTMLElement;
  private gameView: HTMLElement;
  private form: HTMLFormElement;
  private input: HTMLInputElement;
  private errorMessage: HTMLElement;
  private boardContainer: HTMLElement;
  private gameStatus: HTMLElement;
  private playAgainButton: HTMLButtonElement;

  private readonly WORD_LENGTH = 5;
  private readonly MAX_GUESSES = 6;
  private currentGuessIndex = 0;
  private availableWords: string[] = [];
  private isGameRunning = false;

  constructor() {
    this.setupView = document.getElementById('setup-view')!;
    this.gameView = document.getElementById('game-view')!;
    this.form = document.getElementById('secret-word-form') as HTMLFormElement;
    this.input = document.getElementById('secret-word-input') as HTMLInputElement;
    this.errorMessage = document.getElementById('error-message')!;
    this.boardContainer = document.getElementById('game-board')!;
    this.gameStatus = document.getElementById('game-status')!;
    this.playAgainButton = document.getElementById('play-again-button') as HTMLButtonElement;

    this.form.addEventListener('submit', this.handleFormSubmit.bind(this));
    this.playAgainButton.addEventListener('click', this.resetGame.bind(this));
  }

  private handleFormSubmit(event: SubmitEvent): void {
    event.preventDefault();
    if (this.isGameRunning) return;

    const word = this.input.value.trim().toLowerCase();

    if (word.length !== this.WORD_LENGTH) {
      this.showError(`Word must be ${this.WORD_LENGTH} letters long.`);
      return;
    }
    
    if (!/^[a-z]{5}$/.test(word)) {
      this.showError('Word must contain only letters.');
      return;
    }

    if (!WORD_LIST.includes(word)) {
        this.showError('Please use a valid English word from the list.');
        return;
    }

    this.secretWord = word;
    this.startGame();
  }
  
  private showError(message: string): void {
    this.errorMessage.textContent = message;
    this.input.focus();
    setTimeout(() => {
        this.errorMessage.textContent = '';
    }, 3000);
  }

  private startGame(): void {
    this.isGameRunning = true;
    this.setupView.classList.add('hidden');
    this.gameView.classList.remove('hidden');
    this.createBoard();
    this.runAIGuessingSequence();
  }

  private createBoard(): void {
    this.boardContainer.innerHTML = ''; // Clear previous board if any
    for (let i = 0; i < this.MAX_GUESSES; i++) {
      const row = document.createElement('div');
      row.className = 'board-row';
      for (let j = 0; j < this.WORD_LENGTH; j++) {
        const tile = document.createElement('div');
        tile.className = 'tile';
        row.appendChild(tile);
      }
      this.boardContainer.appendChild(row);
    }
  }

  private async runAIGuessingSequence(): Promise<void> {
    this.gameStatus.textContent = 'Okay, I have your word. I will now make my guesses.';
    this.availableWords = [...WORD_LIST];

    let guess = this.availableWords[Math.floor(Math.random() * this.availableWords.length)];

    for (let i = 0; i < this.MAX_GUESSES; i++) {
        this.currentGuessIndex = i;
        
        await this.delay(1200);
        this.displayGuess(guess, i);
        
        const feedback = this.generateFeedback(guess); // returns ['correct', 'present', 'absent', ...]
        await this.delay(1500); // delay for animation
        this.displayFeedback(feedback, i);

        if (feedback.every(f => f === 'correct')) {
            this.endGame(true);
            return;
        }

        this.filterWordList(guess, feedback);

        if (this.availableWords.length === 0) {
            this.endGame(false);
            return;
        }

        guess = this.chooseNextGuess();
    }

    this.endGame(false); // Ran out of guesses
  }

  private displayGuess(guess: string, rowIndex: number): void {
    const row = this.boardContainer.children[rowIndex] as HTMLElement;
    if (!row) return;

    guess.split('').forEach((letter, index) => {
        const tile = row.children[index] as HTMLElement;
        tile.textContent = letter;
        tile.classList.add('filled');
    });
  }
  
  private displayFeedback(feedback: string[], rowIndex: number): void {
    const row = this.boardContainer.children[rowIndex] as HTMLElement;
    if (!row) return;

    feedback.forEach((status, index) => {
      const tile = row.children[index] as HTMLElement;
      tile.classList.add(status, 'reveal');
    });
  }

  private generateFeedback(guess: string): string[] {
    const secret = this.secretWord;
    const feedback: string[] = Array(this.WORD_LENGTH).fill('absent');
    const secretLetterCounts: { [key: string]: number } = {};

    for (const letter of secret) {
        secretLetterCounts[letter] = (secretLetterCounts[letter] || 0) + 1;
    }

    // First pass for 'correct' (Green)
    for (let i = 0; i < this.WORD_LENGTH; i++) {
        if (guess[i] === secret[i]) {
            feedback[i] = 'correct';
            secretLetterCounts[guess[i]]--;
        }
    }

    // Second pass for 'present' (Yellow)
    for (let i = 0; i < this.WORD_LENGTH; i++) {
        if (feedback[i] === 'correct') {
            continue;
        }
        if (secret.includes(guess[i]) && secretLetterCounts[guess[i]] > 0) {
            feedback[i] = 'present';
            secretLetterCounts[guess[i]]--;
        }
    }
    return feedback;
  }

  private filterWordList(guess: string, feedback: string[]): void {
    this.availableWords = this.availableWords.filter(word => {
        // A word is valid if it could have been the secret word and produced the same feedback.
        const tempFeedback = this.generateFeedbackForFilter(guess, word);
        return tempFeedback.every((status, i) => status === feedback[i]);
    });
  }

  private generateFeedbackForFilter(guess: string, potentialSecret: string): string[] {
      // This is a duplicate of generateFeedback but takes the secret as an arg
      // to avoid messing with the class's real secretWord property during filtering.
      const feedback: string[] = Array(this.WORD_LENGTH).fill('absent');
      const secretLetterCounts: { [key: string]: number } = {};
      for (const letter of potentialSecret) {
          secretLetterCounts[letter] = (secretLetterCounts[letter] || 0) + 1;
      }
      for (let i = 0; i < this.WORD_LENGTH; i++) {
          if (guess[i] === potentialSecret[i]) {
              feedback[i] = 'correct';
              secretLetterCounts[guess[i]]--;
          }
      }
      for (let i = 0; i < this.WORD_LENGTH; i++) {
          if (feedback[i] === 'correct') continue;
          if (potentialSecret.includes(guess[i]) && secretLetterCounts[guess[i]] > 0) {
              feedback[i] = 'present';
              secretLetterCounts[guess[i]]--;
          }
      }
      return feedback;
  }

  private chooseNextGuess(): string {
    if (this.availableWords.length > 0) {
        // Simple strategy: pick the first available word.
        // A more advanced AI might pick a word that best splits the remaining options.
        return this.availableWords[0];
    }
    // Fallback if the word list gets exhausted (e.g., user's word not in list)
    return "oops";
  }

  private endGame(isWin: boolean): void {
    if (isWin) {
        this.gameStatus.innerHTML = `I got it! Your word was <strong>${this.secretWord.toUpperCase()}</strong>!`;
    } else {
        this.gameStatus.innerHTML = `I couldn't get it! You win! Your word was <strong>${this.secretWord.toUpperCase()}</strong>.`;
    }
    this.playAgainButton.classList.remove('hidden');
    this.isGameRunning = false;
  }

  private resetGame(): void {
    this.secretWord = '';
    this.currentGuessIndex = 0;
    this.setupView.classList.remove('hidden');
    this.gameView.classList.add('hidden');
    this.playAgainButton.classList.add('hidden');
    this.input.value = '';
    this.gameStatus.textContent = '';
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Simple word list needed for the AI to make guesses.
// In a real app, this would be a much larger, external file.
new WordleGame();