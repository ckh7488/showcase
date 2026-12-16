import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from scripts import validate


class CollectionTests(unittest.TestCase):
    def setUp(self):
        self.leaf = dict(id='trial', title='Trial', summary='First trial', members=['a'])
        folder = dict(id='tests', title='Tests', summary='All tests', folders=[self.leaf])
        self.root = dict(id='probe', title='Probe', summary='RF', category='Hardware',
                         intro=['Purpose', 'Reading order'], folders=[folder])

    def check(self):
        return validate.check_collections([self.root], {'a', 'b'}, lambda *_: None)

    def test_single_report_at_depth_and_optional_intro(self):
        self.assertEqual(self.check(), [])
        self.root['members'] = ['b']
        self.assertEqual(self.check(), [])

    def test_unique_owner_and_registered_reports(self):
        for member in ('a', 'missing'):
            with self.subTest(member=member):
                self.root['members'] = [member]
                self.assertTrue(any('unknown or repeated report' in e for e in self.check()))

    def test_empty_folder_and_invalid_intro(self):
        self.leaf.update(members=[], intro='text')
        errors = self.check()
        self.assertTrue(any('provide report IDs' in e for e in errors))
        self.assertTrue(any('intro' in e for e in errors))

    def test_shortcut_can_reuse_report_but_must_reach_section(self):
        with TemporaryDirectory() as tmp, patch.object(validate, 'ROOT', Path(tmp)):
            report = Path(tmp) / 'reports' / 'a'
            report.mkdir(parents=True)
            (report / 'index.html').write_text('<section id="setup"></section>', encoding='utf-8')
            ref = dict(title='Setup', path='reports/a/#setup')
            self.root['folders'][0]['shortcuts'] = [ref]
            self.assertEqual(self.check(), [])
            ref['pin'] = True
            self.assertIn('invalid shortcut', self.check()[0])
            del ref['pin']
            ref['path'] = 'reports/a/#deleted'
            self.assertIn('missing shortcut target', self.check()[0])

    def test_main_and_existing_resource_paths(self):
        report = dict(id='a', path='reports/a/')
        self.assertIsNone(validate.check_document_kind(report, {'a'}))
        report.update(id='guide', kind='resource', owner='a', path='reports/a/assembly-guide.html')
        self.assertIsNone(validate.check_document_kind(report, {'a'}))
        for bad in (dict(owner='other'), dict(kind='main'), dict(kind='draft'),
                    dict(path='reports/a/../b/index.html'), dict(path='reports/a/index.html')):
            with self.subTest(bad=bad):
                self.assertTrue(validate.check_document_kind({**report, **bad}, {'a'}))

    def test_plans_are_readable_resources_and_not_dated_results(self):
        plan = dict(id='test-plan', path='reports/test-plan/', planned=True)
        self.assertTrue(validate.check_document_kind(plan, {'test-plan'}))
        plan['kind'] = 'resource'
        self.assertIsNone(validate.check_document_kind(plan, {'test-plan'}))
        plan['planned'] = 'yes'
        self.assertTrue(validate.check_document_kind(plan, {'test-plan'}))

    def test_flow_links_do_not_reassign_articles(self):
        doc = dict(id='a', title='Manual', caption='Probe')
        step = dict(name='Probe', icon='probe', entries=[doc])
        later = dict(name='Later', icon='check', planned=True)
        side = dict(id='b', after=1, name='PC')
        self.root['flow'] = dict(steps=[step, step, later], branch=side)
        self.assertEqual(self.check(), [])
        step['entries'] = [doc] * 6
        self.assertEqual(self.check(), [])
        step['entries'].append(doc)
        self.assertTrue(self.check())
        step['entries'] = [doc]
        doc['anchor'] = 'missing'
        errors = validate.check_collections([self.root], {'a', 'b'}, lambda *_: None, {'a': {'assembly'}})
        self.assertTrue(any('missing flow section' in e for e in errors))
        doc['id'] = 'unknown'
        self.assertTrue(any('flow document' in e for e in self.check()))
        side['after'] = 3
        self.assertTrue(any('side branch' in e for e in self.check()))
        later['entries'] = [doc]
        self.assertTrue(any('planned' in e for e in self.check()))


class RedirectTests(unittest.TestCase):
    def test_merged_report_only_keeps_redirect_and_mirrored_downloads(self):
        with TemporaryDirectory() as root:
            old, current = Path(root)/'old', Path(root)/'current'
            old.mkdir()
            current.mkdir()
            entry = old/'index.html'
            entry.write_text('<a href="../current/">Merged</a>', encoding='utf-8')
            self.assertFalse(validate.is_report_redirect(old, {'current'}))
            entry.write_text('<meta http-equiv="refresh" content="0;url=../current/">'
                             '<a href="../current/">Merged</a>', encoding='utf-8')
            self.assertFalse(validate.is_report_redirect(old, {'different'}))
            self.assertTrue(validate.is_report_redirect(old, {'current'}))
            (old/'data.json').write_bytes(b'[]')
            self.assertFalse(validate.is_report_redirect(old, {'current'}))
            (current/'data.json').write_bytes(b'[]')
            self.assertTrue(validate.is_report_redirect(old, {'current'}))
            (current/'data.json').write_bytes(b'[1]')
            self.assertFalse(validate.is_report_redirect(old, {'current'}))
