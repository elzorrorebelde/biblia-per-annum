# Copyright 2026 Jorge Javier Araya Navarro <jorgearaya@pm.me>
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as published by
# the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
# GNU Affero General Public License for more details.
#
# You should have received a copy of the GNU Affero General Public License
# along with this program.  If not, see <https://www.gnu.org/licenses/>.

# remedy: license header updater (fork of fbiville/headache),
# packaged from https://github.com/elzorrorebelde/remedy.
{ lib, buildGoModule, fetchFromGitHub }:

buildGoModule {
  pname = "remedy";
  version = "1.1";

  src = fetchFromGitHub {
    owner = "elzorrorebelde";
    repo = "remedy";
    rev = "b7e46e80674358255f79bb4a33df10db8383c304";
    hash = "sha256-lhT7LgcImCqMsI44zU5qbCogtW73k4HmIH1cQIHCuAA=";
  };

  vendorHash = "sha256-5Xakc3ou2xJWQKzpgHkv5xTihRtU+9pFD+Afbjoeiks=";

  subPackages = [ "cmd/remedy" ];

  meta = {
    description = "Opinionated license header updater";
    homepage = "https://github.com/elzorrorebelde/remedy";
    license = lib.licenses.asl20;
    mainProgram = "remedy";
    platforms = lib.platforms.linux;
  };
}
