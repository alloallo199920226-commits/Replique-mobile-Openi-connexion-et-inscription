import os
import unittest
from unittest.mock import patch

from backend.config import admin_path


class AdminPathTests(unittest.TestCase):
    def test_admin_variable_normalizes_path_and_takes_precedence(self):
        for value in ("new-admin-2026", "/new-admin-2026"):
            with self.subTest(value=value), patch.dict(
                os.environ, {"admin": value, "ADMIN_PATH": "/legacy-admin"}, clear=True
            ):
                self.assertEqual(admin_path(), "/new-admin-2026")

    def test_legacy_variable_and_default_remain_supported(self):
        with patch.dict(os.environ, {"ADMIN_PATH": "/legacy-admin"}, clear=True):
            self.assertEqual(admin_path(), "/legacy-admin")
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(admin_path(), "/console")

    def test_reserved_or_invalid_paths_are_not_accepted(self):
        for value in ("api", "/login", "../secret", "/admin/nested", "a" * 81):
            with self.subTest(value=value), patch.dict(os.environ, {"admin": value}, clear=True):
                self.assertEqual(admin_path(), "/console")
