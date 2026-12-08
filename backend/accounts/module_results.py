"""Read-only module results. No attempt completion or referral side effects."""
from django.db.models import Max, Subquery
from .models import CourseEnrollment, CourseSection, QuizAttempt, TrainingQuiz
from .referrals import PASS_GRADE, grade


def learning_results(users, viewer=None):
    users = list(users)
    memberships = {u.pk: {u.registration_course_id} - {None} for u in users}
    if not users:
        return {}
    restricted = viewer is not None and not viewer.is_superuser and viewer.role == 'course_head'
    enrollments = CourseEnrollment.objects.filter(user_id__in=memberships)
    attempts = QuizAttempt.objects.filter(user_id__in=memberships, quiz__course__isnull=False)
    if restricted:
        enrollments = enrollments.filter(course__owner=viewer)
        attempts = attempts.filter(quiz__course__owner=viewer)
    for uid, cid in enrollments.values_list('user_id', 'course_id'):
        memberships[uid].add(cid)
    latest_ids = attempts.order_by().values('user_id', 'quiz_id').annotate(last=Max('pk')).values('last')
    latest = {}
    for attempt in QuizAttempt.objects.filter(pk__in=Subquery(latest_ids)).select_related('quiz').defer('quiz__questions'):
        memberships[attempt.user_id].add(attempt.quiz.course_id)
        latest[(attempt.user_id, attempt.quiz_id)] = attempt
    courses = CourseSection.objects.filter(pk__in=set().union(*memberships.values())).order_by('title', 'pk')
    if restricted:
        courses = courses.filter(owner=viewer)
    courses = list(courses)
    quizzes = {}
    for quiz in TrainingQuiz.objects.filter(course_id__in=[c.pk for c in courses]).defer('questions').order_by('module', 'pk'):
        quizzes.setdefault((quiz.course_id, quiz.module or 1), []).append(quiz)
    results = {}
    for user in users:
        rows = []
        for course in courses:
            if course.pk not in memberships[user.pk]:
                continue
            modules = []
            for number in (1, 2):
                tests = []
                for quiz in quizzes.get((course.pk, number), []):
                    attempt = latest.get((user.pk, quiz.pk))
                    state, score, correct, total, finished = 'not_started', None, None, None, None
                    if attempt:
                        if attempt.status == 'active':
                            state = 'in_progress'
                        else:
                            total = len(attempt.snapshot)
                            correct = 0 if attempt.status == 'failed' else sum(attempt.answers.get(q['id']) == q['correct_id'] for q in attempt.snapshot)
                            score = grade(correct, total)
                            state = 'passed' if score >= PASS_GRADE else 'failed'
                            finished = attempt.finished_at.isoformat() if attempt.finished_at else None
                    tests.append({'id': quiz.pk, 'title': quiz.title, 'state': state, 'grade': score, 'correct_answers': correct, 'total': total, 'finished_at': finished})
                passed = sum(t['state'] == 'passed' for t in tests)
                states = {t['state'] for t in tests}
                state = ('not_available' if not tests else 'passed' if passed == len(tests) else 'failed' if 'failed' in states else 'in_progress' if 'in_progress' in states else 'partial' if passed else 'not_started')
                modules.append({'module': number, 'state': state, 'passed_tests': passed, 'total_tests': len(tests), 'tests': tests})
            rows.append({'id': course.pk, 'title': course.title, 'passed': all(m['state'] == 'passed' for m in modules), 'modules': modules})
        results[user.pk] = {'passed': bool(rows) and all(r['passed'] for r in rows), 'courses': rows, 'pass_grade': PASS_GRADE}
    return results
